import { useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import { Button, Field, Input } from "@/components/ui";

const DEMO = [
  { username: "modir1", label: "مدیر مدرسه" },
  { username: "moallem1", label: "معلم" },
  { username: "danesh1", label: "دانش‌آموز" },
  { username: "valed1", label: "والد" },
  { username: "mali1", label: "مسئول مالی" },
  { username: "superadmin", label: "مدیر سامانه" },
];

export function Login() {
  const { user, login } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/app/dashboard" replace />;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(username.trim(), password);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--surface)] p-4">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl border border-line bg-white shadow-xl md:grid-cols-2 dark:border-slate-800 dark:bg-slate-900">
        <div className="hidden flex-col justify-between bg-brand p-8 text-white md:flex">
          <div>
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/15 text-sm font-bold">SS</div>
            <h1 className="mt-6 text-2xl font-semibold leading-relaxed">اسمارت اسکول</h1>
            <p className="mt-2 text-sm text-white/80">
              سامانه یکپارچه مدیریت چند مدرسه: دانش‌آموزان، حضور و غیاب، نمرات، امور مالی و گزارش‌های مدیریتی.
            </p>
          </div>
          <p className="text-[11px] text-white/60">نسخه دمو برای مدارس ایران · تقویم شمسی · رابط راست‌به‌چپ</p>
        </div>

        <div className="p-6 sm:p-8">
          <h2 className="text-lg font-semibold text-ink dark:text-white">ورود به حساب</h2>
          <p className="mt-1 text-xs text-muted">نام کاربری و رمز عبور خود را وارد کنید.</p>

          <form onSubmit={submit} className="mt-5 space-y-3">
            <Field label="نام کاربری">
              <Input value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" />
            </Field>
            <Field label="رمز عبور">
              <Input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
              />
            </Field>
            {error ? <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p> : null}
            <Button className="w-full" disabled={busy}>
              {busy ? "در حال ورود..." : "ورود"}
            </Button>
          </form>

          <div className="mt-6 rounded-xl border border-dashed border-line p-3 dark:border-slate-700">
            <p className="text-[11px] font-medium text-muted">حساب‌های نمونه (رمز همه: ۱۲۳۴۵۶)</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {DEMO.map((item) => (
                <button
                  key={item.username}
                  type="button"
                  onClick={() => {
                    setUsername(item.username);
                    setPassword("123456");
                  }}
                  className="rounded-lg bg-slate-100 px-2 py-1 text-[11px] text-ink hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-100"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
