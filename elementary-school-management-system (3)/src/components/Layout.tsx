import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { ROLE_LABELS, toJalaliDateTime } from "@/lib/format";
import { Button } from "@/components/ui";

const NAV: Record<string, { to: string; label: string }[]> = {
  super_admin: [
    { to: "/app/dashboard", label: "داشبورد مرکزی" },
    { to: "/app/schools", label: "مدیریت مدارس" },
    { to: "/app/plans", label: "پلن‌های اشتراک" },
    { to: "/app/subscriptions", label: "اشتراک‌ها" },
    { to: "/app/tickets", label: "پشتیبانی" },
    { to: "/app/reports", label: "گزارش‌های سراسری" },
    { to: "/app/audit", label: "گزارش فعالیت‌ها" },
    { to: "/app/announcements", label: "اطلاعیه‌های عمومی" },
  ],
  principal: [
    { to: "/app/dashboard", label: "داشبورد" },
    { to: "/app/students", label: "دانش‌آموزان" },
    { to: "/app/teachers", label: "معلمان" },
    { to: "/app/staff", label: "کارکنان" },
    { to: "/app/classes", label: "کلاس‌ها" },
    { to: "/app/subjects", label: "دروس" },
    { to: "/app/academic-years", label: "سال تحصیلی" },
    { to: "/app/timetable", label: "برنامه هفتگی" },
    { to: "/app/attendance", label: "حضور و غیاب" },
    { to: "/app/grades", label: "نمرات" },
    { to: "/app/exams", label: "امتحانات" },
    { to: "/app/report-cards", label: "کارنامه" },
    { to: "/app/finance", label: "امور مالی" },
    { to: "/app/discipline", label: "انضباط" },
    { to: "/app/counseling", label: "مشاوره" },
    { to: "/app/announcements", label: "اطلاعیه‌ها" },
    { to: "/app/library", label: "کتابخانه" },
    { to: "/app/transport", label: "سرویس مدرسه" },
    { to: "/app/reports", label: "گزارش‌ها" },
    { to: "/app/users", label: "کاربران و دسترسی" },
  ],
  vice_principal: [
    { to: "/app/dashboard", label: "داشبورد" },
    { to: "/app/students", label: "دانش‌آموزان" },
    { to: "/app/attendance", label: "حضور و غیاب" },
    { to: "/app/discipline", label: "انضباط" },
    { to: "/app/announcements", label: "اطلاعیه‌ها" },
    { to: "/app/reports", label: "گزارش‌ها" },
    { to: "/app/messages", label: "پیام‌ها" },
  ],
  finance: [
    { to: "/app/dashboard", label: "داشبورد" },
    { to: "/app/finance", label: "امور مالی" },
    { to: "/app/students", label: "دانش‌آموزان" },
    { to: "/app/reports", label: "گزارش‌ها" },
    { to: "/app/messages", label: "پیام‌ها" },
  ],
  teacher: [
    { to: "/app/dashboard", label: "داشبورد" },
    { to: "/app/classes", label: "کلاس‌های من" },
    { to: "/app/students", label: "دانش‌آموزان" },
    { to: "/app/attendance", label: "حضور و غیاب" },
    { to: "/app/grades", label: "ثبت نمرات" },
    { to: "/app/homework", label: "تکالیف" },
    { to: "/app/exams", label: "آزمون‌ها" },
    { to: "/app/timetable", label: "برنامه هفتگی" },
    { to: "/app/messages", label: "پیام‌ها" },
  ],
  student: [
    { to: "/app/dashboard", label: "داشبورد من" },
    { to: "/app/grades", label: "نمرات" },
    { to: "/app/report-cards", label: "کارنامه" },
    { to: "/app/attendance", label: "حضور و غیاب" },
    { to: "/app/timetable", label: "برنامه هفتگی" },
    { to: "/app/homework", label: "تکالیف" },
    { to: "/app/exams", label: "آزمون‌ها" },
    { to: "/app/announcements", label: "اطلاعیه‌ها" },
    { to: "/app/messages", label: "پیام‌ها" },
  ],
  parent: [
    { to: "/app/dashboard", label: "داشبورد" },
    { to: "/app/children", label: "فرزندان من" },
    { to: "/app/grades", label: "نمرات" },
    { to: "/app/report-cards", label: "کارنامه" },
    { to: "/app/attendance", label: "حضور و غیاب" },
    { to: "/app/homework", label: "تکالیف" },
    { to: "/app/timetable", label: "برنامه هفتگی" },
    { to: "/app/finance", label: "شهریه و پرداخت" },
    { to: "/app/announcements", label: "اطلاعیه‌ها" },
    { to: "/app/messages", label: "پیام‌ها" },
  ],
  counselor: [
    { to: "/app/dashboard", label: "داشبورد" },
    { to: "/app/reports", label: "تحلیل تحصیلی" },
    { to: "/app/at-risk", label: "دانش‌آموزان نیازمند پیگیری" },
    { to: "/app/counseling", label: "پرونده مشاوره" },
  ],
};

export function Layout() {
  const { user, data, logout } = useAuth();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [dark, setDark] = useState(() => localStorage.getItem("ss_theme") === "dark");
  const [notifications, setNotifications] = useState<{ items: any[]; unread: number }>({ items: [], unread: 0 });
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfile, setShowProfile] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("ss_theme", dark ? "dark" : "light");
  }, [dark]);

  useEffect(() => {
    api<{ items: any[]; unread: number }>("/notifications").then(setNotifications).catch(() => {});
  }, []);

  const nav = NAV[user?.role] || NAV.principal;
  const current = nav.find((item) => item.to === location.pathname)?.label || "پنل";

  return (
    <div className="min-h-screen bg-[var(--surface)] text-ink dark:bg-slate-950 dark:text-slate-100">
      <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-line bg-white/95 px-4 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
        <button
          onClick={() => setOpen(true)}
          className="rounded-lg border border-line px-2 py-1.5 text-sm lg:hidden dark:border-slate-700"
          aria-label="منو"
        >
          ☰
        </button>
        <div className="min-w-0">
          <p className="truncate text-[11px] text-muted">{data?.school?.name || "سامانه مدیریت مدارس"}</p>
          <h1 className="truncate text-sm font-semibold">{current}</h1>
        </div>

        <div className="ms-auto flex items-center gap-1.5">
          <button
            onClick={() => setDark((value) => !value)}
            className="rounded-lg border border-line p-2 text-xs dark:border-slate-700"
            aria-label="theme"
          >
            {dark ? "☀" : "☾"}
          </button>

          <div className="relative">
            <button
              onClick={() => {
                setShowNotifications((value) => !value);
                setShowProfile(false);
              }}
              className="relative rounded-lg border border-line px-2 py-1.5 text-sm dark:border-slate-700"
              aria-label="notifications"
            >
              🔔
              {notifications.unread > 0 ? (
                <span className="absolute -top-1 -left-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] text-white">
                  {notifications.unread}
                </span>
              ) : null}
            </button>
            {showNotifications ? (
              <div className="absolute top-12 left-0 z-40 w-80 rounded-2xl border border-line bg-white p-2 shadow-xl dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between px-2 py-1">
                  <span className="text-xs font-semibold">اعلان‌ها</span>
                  <button onClick={markAllRead} className="text-[11px] text-brand">خواندن همه</button>
                </div>
                <div className="max-h-80 overflow-y-auto">
                  {notifications.items.length ? (
                    notifications.items.slice(0, 12).map((item) => (
                      <div key={item.id} className={"rounded-xl px-2 py-2 " + (item.is_read ? "" : "bg-blue-50/60 dark:bg-blue-950/40")}>
                        <p className="text-xs font-medium">{item.title}</p>
                        <p className="mt-0.5 text-[11px] text-muted">{item.body}</p>
                        <p className="mt-1 text-[10px] text-muted">{toJalaliDateTime(item.created_at)}</p>
                      </div>
                    ))
                  ) : (
                    <p className="px-2 py-6 text-center text-xs text-muted">اعلانی ندارید.</p>
                  )}
                </div>
              </div>
            ) : null}
          </div>

          <div className="relative">
            <button
              onClick={() => {
                setShowProfile((value) => !value);
                setShowNotifications(false);
              }}
              className="flex items-center gap-2 rounded-xl border border-line px-2 py-1.5 text-sm dark:border-slate-700"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand text-[11px] font-bold text-white">
                {(user?.full_name || "?").slice(0, 1)}
              </span>
              <span className="hidden text-xs sm:block">{user?.full_name}</span>
            </button>
            {showProfile ? (
              <div className="absolute top-12 left-0 z-40 w-52 rounded-2xl border border-line bg-white p-2 shadow-xl dark:border-slate-800 dark:bg-slate-900">
                <p className="px-2 py-1 text-xs font-semibold">{user?.full_name}</p>
                <p className="px-2 pb-2 text-[11px] text-muted">{ROLE_LABELS[user?.role] || user?.role}</p>
                <NavLink to="/app/settings" onClick={() => setShowProfile(false)} className="block rounded-lg px-2 py-2 text-xs hover:bg-slate-50 dark:hover:bg-slate-800">
                  تنظیمات حساب
                </NavLink>
                <button onClick={() => logout()} className="mt-1 w-full rounded-lg px-2 py-2 text-right text-xs text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40">
                  خروج از حساب
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </header>

      <div className="flex">
        <aside
          className={`fixed inset-y-0 right-0 z-40 w-72 border-l border-line bg-white p-3 transition-transform dark:border-slate-800 dark:bg-slate-900 lg:sticky lg:top-16 lg:h-[calc(100vh-4rem)] lg:translate-x-0 ${
            open ? "translate-x-0" : "translate-x-full"
          }`}
        >
          <div className="mb-3 flex items-center gap-2 px-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-xs font-bold text-white">SS</span>
            <div className="leading-tight">
              <p className="text-sm font-semibold">اسمارت اسکول</p>
              <p className="text-[11px] text-muted">{data?.school?.name || "مدیریت چند مدرسه"}</p>
            </div>
          </div>
          <nav className="flex max-h-[calc(100vh-9rem)] flex-col gap-0.5 overflow-y-auto">
            {nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  `flex min-h-10 items-center rounded-xl px-3 text-sm transition ${
                    isActive
                      ? "bg-blue-50 font-semibold text-brand-dark dark:bg-blue-950 dark:text-blue-200"
                      : "text-muted hover:bg-slate-50 hover:text-ink dark:hover:bg-slate-800 dark:hover:text-slate-100"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </aside>

        {open ? <div className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden" onClick={() => setOpen(false)} /> : null}

        <main className="min-w-0 flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );

  async function markAllRead() {
    await api("/notifications/read-all", { method: "POST" });
    setNotifications((prev) => ({ items: prev.items.map((item) => ({ ...item, is_read: true })), unread: 0 }));
  }
}
