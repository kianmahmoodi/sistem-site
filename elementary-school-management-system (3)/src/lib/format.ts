const nf = new Intl.NumberFormat("fa-IR");

export const faNumber = (value: number | string | null | undefined) =>
  nf.format(Number(value || 0));

export const money = (value: number | string | null | undefined) =>
  `${nf.format(Math.round(Number(value || 0)))} تومان`;

export const score = (value: number | string | null | undefined) =>
  value === null || value === undefined || value === "" ? "—" : nf.format(Math.round(Number(value) * 10) / 10);

export const percent = (value: number | string | null | undefined) => `${nf.format(Number(value || 0))}٪`;

export const toJalali = (value?: string | null) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("fa-IR", { year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
};

export const toJalaliLong = (value?: string | null) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("fa-IR", {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  }).format(date);
};

export const toJalaliDateTime = (value?: string | null) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("fa-IR", {
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  }).format(date);
};

export const todayISO = () => new Date().toISOString().slice(0, 10);

export const WEEK_DAYS = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];

export const PERIODS = [
  { index: 1, label: "زنگ اول", start: "07:30", end: "08:15" },
  { index: 2, label: "زنگ دوم", start: "08:20", end: "09:05" },
  { index: 3, label: "زنگ سوم", start: "09:20", end: "10:05" },
];

export const ATTENDANCE_LABELS: Record<string, string> = {
  present: "حاضر",
  absent: "غایب",
  late: "تأخیر",
  excused: "مرخص",
  early_leave: "خروج زودتر",
};

export const ROLE_LABELS: Record<string, string> = {
  super_admin: "مدیر سامانه",
  principal: "مدیر مدرسه",
  vice_principal: "معاون",
  finance: "مسئول مالی",
  teacher: "معلم",
  student: "دانش‌آموز",
  parent: "والد",
  counselor: "مشاور",
};

export function downloadCsv(
  filename: string,
  headers: string[],
  rows: (string | number | null | undefined)[][],
) {
  const escape = (value: string | number | null | undefined) => `"${String(value ?? "").replace(/"/g, '""')}"`;
  const csv = [headers.map(escape).join(","), ...rows.map((row) => row.map(escape).join(","))].join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
