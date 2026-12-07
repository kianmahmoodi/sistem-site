import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { money } from "@/lib/format";
import { Button, Card, Field, Input, Select, useToast } from "@/components/ui";

export function PayForm({ onPaid }: { onPaid?: () => void }) {
  const toast = useToast();
  const [invoices, setInvoices] = useState<any[]>([]);
  const [invoiceId, setInvoiceId] = useState("");
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [method, setMethod] = useState("cash");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const [unpaid, partial] = await Promise.all([
        api<any>("/invoices?pageSize=100&status=unpaid"),
        api<any>("/invoices?pageSize=100&status=partial"),
      ]);
      setInvoices([...unpaid.items, ...partial.items]);
    } catch {
      setInvoices([]);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const remainingOf = (invoice: any) =>
    Math.max(0, Number(invoice.amount_toman) - Number(invoice.discount_toman || 0) - Number(invoice.paid_toman || 0));

  const submit = async () => {
    if (!invoiceId) return;
    setSaving(true);
    try {
      const result = await api<any>("/payments", {
        method: "POST",
        body: { invoice_id: Number(invoiceId), amount_toman: Number(amount), method, reference },
      });
      toast.push(`پرداخت ثبت شد · رسید ${result.receipt_no}`);
      setInvoiceId("");
      setAmount("");
      setReference("");
      await load();
      onPaid?.();
    } catch (error) {
      toast.push((error as Error).message, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="p-4">
      <h2 className="text-sm font-semibold">ثبت پرداخت</h2>
      <p className="mt-1 text-[11px] text-muted">
        پرداخت فقط برای صورت‌حساب‌های همین مدرسه ثبت می‌شود و شماره پیگیری تکراری پذیرفته نمی‌شود.
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Field label="صورت‌حساب">
          <Select
            value={invoiceId}
            onChange={(event) => {
              setInvoiceId(event.target.value);
              const target = invoices.find((invoice) => String(invoice.id) === event.target.value);
              setAmount(target ? String(remainingOf(target)) : "");
            }}
            className="w-full"
          >
            <option value="">انتخاب کنید</option>
            {invoices.map((invoice) => (
              <option key={invoice.id} value={invoice.id}>
                {invoice.title} · مانده {money(remainingOf(invoice))}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="مبلغ (تومان)">
          <Input type="number" value={amount} onChange={(event) => setAmount(event.target.value)} />
        </Field>
        <Field label="روش">
          <Select value={method} onChange={(event) => setMethod(event.target.value)} className="w-full">
            <option value="cash">نقدی</option>
            <option value="card">کارت‌خوان</option>
            <option value="transfer">انتقال بانکی</option>
          </Select>
        </Field>
        <Field label="شماره پیگیری">
          <Input value={reference} onChange={(event) => setReference(event.target.value)} placeholder="اختیاری" />
        </Field>
      </div>
      <Button className="mt-3" onClick={submit} disabled={saving || !invoiceId}>
        {saving ? "در حال ثبت..." : "ثبت پرداخت"}
      </Button>
    </Card>
  );
}
