import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { faNumber, score, toJalaliDateTime } from "@/lib/format";
import { Button, Card, Empty, Field, Input, Skeleton, useToast } from "@/components/ui";

export function Children() {
  const { data } = useAuth();
  const children = data?.children || [];
  return (
    <div className="space-y-4">
      <h1 className="text-lg font-semibold">فرزندان من</h1>
      {children.length === 0 ? (
        <Card><Empty title="فرزندی به حساب شما متصل نیست." /></Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {children.map((child: any) => (
            <Card key={child.id} className="p-4">
              <p className="text-sm font-semibold">{child.full_name}</p>
              <p className="mt-1 text-[11px] text-muted">{child.class_title || "بدون کلاس"}</p>
              <div className="mt-3 flex gap-2">
                <Link to="/app/report-cards" className="rounded-lg bg-blue-50 px-2 py-1 text-[11px] text-brand-dark">کارنامه</Link>
                <Link to="/app/grades" className="rounded-lg bg-slate-100 px-2 py-1 text-[11px] text-ink dark:bg-slate-800 dark:text-slate-100">نمرات</Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export function AtRisk() {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api<any>("/counseling/at-risk")
      .then((payload) => setItems(payload.items))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, []);
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold">دانش‌آموزان نیازمند پیگیری</h1>
        <p className="text-xs text-muted">بر اساس میانگین نمرات ثبت‌شده</p>
      </div>
      <Card>
        {loading ? (
          <div className="space-y-2 p-4">{[0, 1, 2].map((index) => <Skeleton key={index} className="h-9 w-full" />)}</div>
        ) : items.length === 0 ? (
          <Empty title="موردی برای پیگیری نیست." />
        ) : (
          <table className="w-full">
            <thead>
              <tr className="text-[11px] text-muted">
                <th className="px-4 py-2 text-right">دانش‌آموز</th>
                <th className="px-4 py-2 text-right">کلاس</th>
                <th className="px-4 py-2 text-right">میانگین</th>
                <th className="px-4 py-2 text-right">تعداد نمره</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="border-t border-line dark:border-slate-800">
                  <td className="px-4 py-2.5 text-xs">{item.full_name}</td>
                  <td className="px-4 py-2.5 text-xs">{item.class_name || "—"}</td>
                  <td className="px-4 py-2 text-xs font-semibold">{score(item.average)}</td>
                  <td className="px-4 py-2 text-xs">{faNumber(item.grade_count)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}

export function AuditLog() {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api<any>("/audit_logs?pageSize=100")
      .then((payload) => setItems(payload.items))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, []);
  return (
    <div className="space-y-4">
      <h1 className="text-lg font-semibold">گزارش فعالیت‌ها</h1>
      <Card>
        {loading ? (
          <div className="space-y-2 p-4">{[0, 1, 2].map((index) => <Skeleton key={index} className="h-9 w-full" />)}</div>
        ) : items.length === 0 ? (
          <Empty title="فعالیتی ثبت نشده است." />
        ) : (
          <div className="divide-y divide-line dark:divide-slate-800">
            {items.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-2 px-4 py-2 text-xs">
                <span className="font-medium">{item.action}</span>
                <span className="text-muted">{item.entity}</span>
                <span className="text-muted">{toJalaliDateTime(item.created_at)}</span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

export function Settings() {
  const { data } = useAuth();
  const toast = useToast();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      await api("/auth/password", { method: "POST", body: { current, next } });
      toast.push("رمز عبور تغییر کرد.");
      setCurrent("");
      setNext("");
    } catch (error) {
      toast.push((error as Error).message, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-semibold">تنظیمات حساب</h1>
      <Card className="p-4">
        <p className="text-sm font-medium">{data?.user?.full_name}</p>
        <p className="text-[11px] text-muted">{data?.roleLabel} · {data?.school?.name || "مدیریت سامانه"}</p>
      </Card>
      <Card className="p-4">
        <h2 className="text-sm font-semibold">تغییر رمز عبور</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Field label="رمز فعلی">
            <Input type="password" value={current} onChange={(event) => setCurrent(event.target.value)} />
          </Field>
          <Field label="رمز جدید">
            <Input type="password" value={next} onChange={(event) => setNext(event.target.value)} />
          </Field>
        </div>
        <Button className="mt-3" onClick={save} disabled={saving || !current || !next}>
          {saving ? "در حال ذخیره..." : "ذخیره رمز"}
        </Button>
      </Card>
    </div>
  );
}
