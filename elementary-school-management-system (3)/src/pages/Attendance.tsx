import { useCallback, useEffect, useState } from "react";
import { api, queryString } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { ATTENDANCE_LABELS, faNumber, toJalali, todayISO } from "@/lib/format";
import { Button, Card, Empty, Field, Input, Select, Skeleton, useToast } from "@/components/ui";

const STATUSES = ["present", "absent", "late", "excused", "early_leave"];
const COLORS: Record<string, string> = {
  present: "bg-emerald-600 text-white",
  absent: "bg-red-600 text-white",
  late: "bg-amber-500 text-white",
  excused: "bg-sky-600 text-white",
  early_leave: "bg-slate-600 text-white",
};

export function Attendance() {
  const { data } = useAuth();
  const toast = useToast();
  const [classId, setClassId] = useState("");
  const [date, setDate] = useState(todayISO());
  const [period, setPeriod] = useState(0);
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!classId && data?.classes?.length) setClassId(String(data.classes[0].id));
  }, [data, classId]);

  const load = useCallback(async () => {
    if (!classId) return;
    setLoading(true);
    try {
      const result = await api<any>(`/attendance/roster${queryString({ class_id: classId, date, period })}`);
      setStudents(result.students);
    } catch (error) {
      toast.push((error as Error).message, "error");
      setStudents([]);
    } finally {
      setLoading(false);
    }
  }, [classId, date, period]);

  useEffect(() => {
    load();
  }, [load]);

  const setStatus = (studentId: number, status: string) => {
    setStudents((prev) => prev.map((student) => (student.id === studentId ? { ...student, status } : student)));
  };

  const save = async () => {
    setSaving(true);
    try {
      const result = await api<any>("/attendance/bulk", {
        method: "POST",
        body: {
          class_id: Number(classId),
          date,
          period,
          records: students.filter((student) => student.status).map((student) => ({
            student_id: student.id,
            status: student.status,
            note: student.note,
          })),
        },
      });
      toast.push(`حضور ثبت شد${result.notified ? ` و ${faNumber(result.notified)} اطلاع به والدین ارسال شد` : ""}.`);
      load();
    } catch (error) {
      toast.push((error as Error).message, "error");
    } finally {
      setSaving(false);
    }
  };

  const counts = STATUSES.map((status) => ({
    status,
    count: students.filter((student) => student.status === status).length,
  }));

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold">حضور و غیاب</h1>
        <p className="text-xs text-muted">ثبت حضور روزانه یا زنگ‌به‌زنگ برای هر کلاس</p>
      </div>

      <Card className="p-3">
        <div className="grid gap-3 sm:grid-cols-4">
          <Field label="کلاس">
            <Select value={classId} onChange={(event) => setClassId(event.target.value)} className="w-full">
              {(data?.classes || []).map((cls: any) => (
                <option key={cls.id} value={cls.id}>{cls.title}</option>
              ))}
            </Select>
          </Field>
          <Field label="تاریخ">
            <Input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
          </Field>
          <Field label="زنگ">
            <Select value={period} onChange={(event) => setPeriod(Number(event.target.value))} className="w-full">
              <option value={0}>روزانه</option>
              <option value={1}>زنگ اول</option>
              <option value={2}>زنگ دوم</option>
              <option value={3}>زنگ سوم</option>
            </Select>
          </Field>
          <div className="flex items-end">
            <Button className="w-full" onClick={save} disabled={saving || !students.length}>
              {saving ? "در حال ذخیره..." : "ثبت حضور"}
            </Button>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-muted">
          <span>تاریخ: {toJalali(date)}</span>
          {counts.map((item) => (
            <span key={item.status}>{ATTENDANCE_LABELS[item.status]}: {faNumber(item.count)}</span>
          ))}
        </div>
      </Card>

      <Card>
        {loading ? (
          <div className="space-y-2 p-4">{[0, 1, 2, 3].map((index) => <Skeleton key={index} className="h-10 w-full" />)}</div>
        ) : students.length === 0 ? (
          <Empty title="دانش‌آموزی در این کلاس نیست." />
        ) : (
          <div className="divide-y divide-line dark:divide-slate-800">
            {students.map((student) => (
              <div key={student.id} className="flex flex-wrap items-center gap-2 px-4 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{student.full_name}</p>
                  <p className="text-[11px] text-muted">{student.student_no || "—"}</p>
                </div>
                <div className="flex flex-wrap gap-1">
                  {STATUSES.map((status) => (
                    <button
                      key={status}
                      onClick={() => setStatus(student.id, status)}
                      className={`rounded-lg px-2 py-1 text-[11px] transition ${
                        student.status === status ? COLORS[status] : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                      }`}
                    >
                      {ATTENDANCE_LABELS[status]}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
