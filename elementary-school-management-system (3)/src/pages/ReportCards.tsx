import { useCallback, useEffect, useState } from "react";
import { api, queryString } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { ATTENDANCE_LABELS, faNumber, score, toJalali } from "@/lib/format";
import { Button, Card, Empty, Field, Select, Skeleton, useToast } from "@/components/ui";

export function ReportCards() {
  const { data, user } = useAuth();
  const toast = useToast();
  const isStaff = ["principal", "vice_principal", "teacher", "counselor"].includes(user?.role || "");
  const options = isStaff
    ? (data?.students || []).map((student: any) => ({ value: String(student.id), label: student.full_name }))
    : user?.role === "parent"
      ? (data?.children || []).map((child: any) => ({ value: String(child.id), label: child.full_name }))
      : (data?.students || []).map((student: any) => ({ value: String(student.id), label: student.full_name }));

  const [studentId, setStudentId] = useState("");
  const [term, setTerm] = useState("term1");
  const [card, setCard] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!studentId && options.length) setStudentId(options[0].value);
  }, [options, studentId]);

  const load = useCallback(async () => {
    if (!studentId) return;
    setLoading(true);
    try {
      const result = await api<any>(`/report-card/${studentId}${queryString({ term })}`);
      setCard(result);
    } catch (error) {
      toast.push((error as Error).message, "error");
      setCard(null);
    } finally {
      setLoading(false);
    }
  }, [studentId, term]);

  useEffect(() => {
    load();
  }, [load]);

  const attendance = (card?.attendance || []).reduce(
    (acc: Record<string, number>, item: any) => ({ ...acc, [item.status]: item.count }),
    {},
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2 print:hidden">
        <div>
          <h1 className="text-lg font-semibold">کارنامه</h1>
          <p className="text-xs text-muted">کارنامه تحصیلی بر اساس نمرات ثبت‌شده</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => window.print()} disabled={!card}>
          چاپ / PDF
        </Button>
      </div>

      <Card className="p-3 print:hidden">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="دانش‌آموز">
            <Select value={studentId} onChange={(event) => setStudentId(event.target.value)} className="w-full">
              {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </Select>
          </Field>
          <Field label="ترم">
            <Select value={term} onChange={(event) => setTerm(event.target.value)} className="w-full">
              <option value="term1">ترم اول</option>
              <option value="term2">ترم دوم</option>
            </Select>
          </Field>
        </div>
      </Card>

      {loading ? (
        <Skeleton className="h-96 w-full" />
      ) : !card ? (
        <Card><Empty title="کارنامه‌ای برای نمایش نیست." /></Card>
      ) : (
        <div className="print-area rounded-2xl border border-line bg-white p-6 text-ink shadow-sm dark:bg-white">
          <div className="flex items-start justify-between border-b border-line pb-4">
            <div>
              <h2 className="text-base font-bold">{card.school?.name}</h2>
              <p className="text-[11px] text-muted">{card.school?.city} · {card.school?.phone}</p>
            </div>
            <div className="text-left text-[11px] text-muted">
              <p>سال تحصیلی: {card.academicYear?.title || "—"}</p>
              <p>ترم: {card.term === "term2" ? "دوم" : "اول"}</p>
            </div>
          </div>

          <div className="mt-4 grid gap-2 text-xs sm:grid-cols-2">
            <p>نام دانش‌آموز: <strong>{card.student?.full_name}</strong></p>
            <p>شماره دانش‌آموزی: {card.student?.student_no || "—"}</p>
            <p>کلاس: {card.class?.title || "—"}</p>
            <p>پایه: {card.gradeLevel?.title || "—"}</p>
          </div>

          <table className="mt-4 w-full border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 text-[11px]">
                <th className="border border-line px-2 py-1.5 text-right">درس</th>
                <th className="border border-line px-2 py-1.5">ضریب</th>
                <th className="border border-line px-2 py-1.5">مستمر</th>
                <th className="border border-line px-2 py-1.5">پایانی</th>
                <th className="border border-line px-2 py-1.5">میانگین</th>
              </tr>
            </thead>
            <tbody>
              {(card.subjects || []).map((subject: any) => (
                <tr key={subject.subject_id}>
                  <td className="border border-line px-2 py-1.5">{subject.title}</td>
                  <td className="border border-line px-2 py-1.5 text-center">{faNumber(subject.coefficient)}</td>
                  <td className="border border-line px-2 py-1.5 text-center">{score(subject.continuous)}</td>
                  <td className="border border-line px-2 py-1.5 text-center">{score(subject.final)}</td>
                  <td className="border border-line px-2 py-1.5 text-center font-semibold">{score(subject.average)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="mt-4 grid gap-3 text-xs sm:grid-cols-2">
            <div className="rounded-lg border border-line p-3">
              <p className="mb-1 font-semibold">میانگین کل: {score(card.overall)}</p>
              <p className="text-[11px] text-muted">محاسبه بر اساس ضریب دروس ثبت‌شده در همین مدرسه</p>
            </div>
            <div className="rounded-lg border border-line p-3">
              <p className="mb-1 font-semibold">خلاصه حضور</p>
              <div className="flex flex-wrap gap-2 text-[11px] text-muted">
                {Object.entries(ATTENDANCE_LABELS).map(([key, label]) => (
                  <span key={key}>{label}: {faNumber(attendance[key] || 0)}</span>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-6 flex items-end justify-between text-[11px] text-muted">
            <div>
              <p>تاریخ صدور: {toJalali(new Date().toISOString())}</p>
              <p className="mt-1">این کارنامه به‌صورت خودکار از سامانه تولید شده است.</p>
            </div>
            <div className="text-center">
              <p className="mb-6">مهر و امضای مدرسه</p>
              <p className="border-t border-dashed border-line pt-1">مدیر مدرسه</p>
            </div>
          </div>
        </div>

      {loading ? <Skeleton className="h-40 w-full print:hidden" /> : null}
      {!loading && !card ? <Empty title="کارنامه‌ای برای نمایش نیست." /> : null}
    </div>
  );
}
