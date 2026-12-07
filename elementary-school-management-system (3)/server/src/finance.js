import { q } from "./db.js";
import { can, audit } from "./auth.js";
import { pushNotify, parentUserIds, rowsOf } from "./notify.js";

const METHODS = new Set(["cash", "card", "transfer", "online"]);

async function myStudentIds(req) {
  if (req.user.role === "student") {
    return (await q("SELECT id FROM students WHERE user_id = $1", [req.user.id])).rows.map((r) => r.id);
  }
  return (
    await q("SELECT student_id FROM student_parents WHERE parent_user_id = $1", [req.user.id])
  ).rows.map((r) => r.student_id);
}

export function financeRoutes(app) {
  app.get("/api/payments", async (req, res, next) => {
    try {
      const params = [];
      const clauses = [];
      if (req.user.role !== "super_admin") {
        clauses.push("p.school_id = $1");
        params.push(req.user.school_id);
      }
      if (["parent", "student"].includes(req.user.role)) {
        const ids = await myStudents(req);
        params.push(ids.length ? ids : [-1]);
        clauses.push(`p.student_id = ANY($${params.length}::int[])`);
      }
      if (req.query.invoice_id) {
        params.push(Number(req.query.invoice_id));
        clauses.push(`p.invoice_id = $${params.length}`);
      }
      const where = clauses.length ? clauses.join(" AND ") : "1=1";
      const list = await q(
        `SELECT p.*, st.full_name AS student_name FROM payments p
           LEFT JOIN students st ON st.id = p.student_id
          WHERE ${where} ORDER BY p.paid_at DESC NULLS LAST, p.id DESC LIMIT 100`,
        params,
      );
      res.json({ items: rowsOf(list) });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/payments", async (req, res, next) => {
    try {
      if (!["finance", "principal", "super_admin"].includes(req.user.role))
        return res.status(403).json({ error: "ثبت پرداخت فقط توسط واحد مالی مجاز است." });
      const invoiceId = Number(req.body?.invoice_id);
      if (!invoiceId) return res.status(400).json({ error: "صورت‌حساب را انتخاب کنید." });

      const invoice = (await q("SELECT * FROM invoices WHERE id = $1", [invoiceId])).rows[0];
      if (!invoice) return res.status(404).json({ error: "صورتحساب یافت نشد." });
      if (req.user.role !== "super_admin" && invoice.school_id !== req.user.school_id)
        return res.status(403).json({ error: "دسترسی ندارید." });
      if (invoice.status === "void") return res.status(400).json({ error: "این صورت‌حساب باطل شده است." });

      const net = Number(invoice.amount_toman) - Number(invoice.discount_toman || 0);
      const remaining = Math.max(0, net - Number(invoice.paid_toman || 0));
      const amount = Number(req.body?.amount_toman);
      if (!amount || amount <= 0) return res.status(400).json({ error: "مبلغ پرداخت معتبر نیست." });
      if (amount > remaining)
        return res.status(400).json({ error: `مبلغ بیشتر از مانده صورت‌حساب (${remaining.toLocaleString("fa-IR")} تومان) است.` });

      const method = ["cash", "card", "online", "transfer"].includes(req.body?.method) ? req.body.method : "cash";
      const reference = String(req.body?.reference || "").trim();
      if (reference) {
        const duplicate = await q(
          "SELECT id FROM payments WHERE school_id = $1 AND reference = $2 LIMIT 1",
          [invoice.school_id, reference],
        );
        if (duplicate.rowCount) return res.status(409).json({ error: "این شماره پیگیری قبلاً ثبت شده است." });
      }

      const inserted = await q(
        `INSERT INTO payments (school_id, invoice_id, student_id, amount_toman, method, reference, status, paid_at, recorded_by)
         VALUES ($1,$2,$3,$4,$5,$6,'verified', now(), $7) RETURNING *`,
        [invoice.school_id, invoice.id, invoice.student_id, amount, method, reference, req.user.id],
      );
      const payment = inserted.rows[0];
      const receiptNo = `RC-${String(payment.id).padStart(6, "0")}`;
      await q("UPDATE payments SET receipt_no = $1 WHERE id = $2", [receiptNo, payment.id]);

      const paid = Number(invoice.paid_toman || 0) + amount;
      const status = paid >= net ? "paid" : paid > 0 ? "partial" : "unpaid";
      await q("UPDATE invoices SET paid_toman = $1, status = $2 WHERE id = $3", [paid, status, invoice.id]);

      const parents = (
        await q("SELECT parent_user_id FROM student_parents WHERE student_id = $1", [invoice.student_id])
      ).rows.map((r) => r.parent_user_id);
      if (parents.length) {
        await q(
          "INSERT INTO notifications (school_id, user_id, title, body, kind, link) VALUES ($1,$2,$3,$4,'payment','/app/finance')",
          [invoice.school_id, parents[0], "پرداخت ثبت شد", `رسید ${receiptNo} برای ${invoice.title}`],
        );
      }
      await audit(req, "payment", "payments", payment.id);
      res.status(201).json({ ...payment, receipt_no: receiptNo, invoice_status: status });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/finance/summary", async (req, res, next) => {
    try {
      if (!["finance", "principal", "super_admin"].includes(req.user.role))
        return res.status(403).json({ error: "دسترسی ندارید." });
      const schoolId = req.user.school_id;
      const invoices = (
        await q(
          `SELECT COALESCE(SUM(amount_toman - discount_toman),0)::bigint AS total,
                  COALESCE(SUM(paid_toman),0)::bigint AS paid,
                  COUNT(*)::int AS count
             FROM invoices WHERE ($1::int IS NULL OR school_id = $1) AND status <> 'void'`,
          [schoolId],
        )
      ).rows[0];
      const expenses = (
        await q(
          `SELECT COALESCE(SUM(amount_toman),0)::bigint AS total FROM expenses
            WHERE ($1::int IS NULL OR school_id = $1)`,
          [schoolId],
        )
      ).rows[0];
      const monthly = rowsOf(
        await q(
          `SELECT to_char(paid_at, 'YYYY-MM') AS month, COALESCE(SUM(amount_toman),0)::bigint AS total
             FROM payments WHERE ($1::int IS NULL OR school_id = $1) AND status = 'verified'
            GROUP BY 1 ORDER BY 1 DESC LIMIT 6`,
          [schoolId],
        ),
      ).reverse();
      const monthlyExpenses = rowsOf(
        await q(
          `SELECT to_char(expense_date, 'YYYY-MM') AS month, COALESCE(SUM(amount_toman),0)::bigint AS total
             FROM expenses WHERE ($1::int IS NULL OR school_id = $1)
            GROUP BY 1 ORDER BY 1 DESC LIMIT 6`,
          [schoolId],
        ),
      ).reverse();
      const recent = rowsOf(
        await q(
          `SELECT p.*, st.full_name AS student_name FROM payments p
             LEFT JOIN students st ON st.id = p.student_id
            WHERE ($1::int IS NULL OR p.school_id = $1) ORDER BY p.id DESC LIMIT 10`,
          [schoolId],
        ),
      );
      const outstanding = rowsOf(
        await q(
          `SELECT i.*, st.full_name AS student_name FROM invoices i
             LEFT JOIN students st ON st.id = i.student_id
            WHERE ($1::int IS NULL OR i.school_id = $1) AND i.status IN ('unpaid','partial')
            ORDER BY i.due_date NULLS LAST LIMIT 10`,
          [schoolId],
        ),
      );
      res.json({
        totals: {
          invoiced: Number(invoices.total),
          collected: Number(invoices.paid),
          outstanding: Math.max(0, Number(invoices.total) - Number(invoices.paid)),
          expenses: Number(expenses.total),
          balance: Number(invoices.paid) - Number(expenses.total),
          invoiceCount: Number(invoices.count),
        },
        monthly,
        monthlyExpenses,
        recent,
        outstanding,
      });
    } catch (error) {
      next(error);
    }
  });
}
