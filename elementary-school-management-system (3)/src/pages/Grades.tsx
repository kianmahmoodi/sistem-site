import { useCallback, useEffect, useMemo, useState } from "react";
import { api, queryString } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { faNumber, score, toJalali } from "@/lib/format";
import { Button, Card, Empty, Field, Input, Select, Skeleton, useToast } from "@/components/ui";

export function Grades() {
  const { data, user, can } = useAuth();
  const toast = useToast();
  const staff = ["principal", "vice_principal", "teacher"].includes(user?.role || "");

  const [classId, setClassId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [term, setTerm] = useState("term1");
  const [kind, setKind] = useState("continuous");
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [readOnlyGrades, setReadOnlyGrades] = useState<any[]>([]);

  const subjectsById = useMemo(() => {
    const map: Record<number, string> = {};
    for (const subject of data?.subjects || []) map[subject.id] = subject.title;
    return map;
  }, [data]);

  useEffect(() => {
    if (!classId && data?.classes?.length) setClassId(String(data.classes[0].id));
    if (!subjectId && data?.subjects?.length) setSubjectId(String(data.subjects[0].id));
  }, [data, classId, subjectId]);

  const loadStaff = useCallback(async () => {
    if (!staff || !classId || !subjectId) return;
    setLoading(true);
    try {
      const [students, grades] = await Promise.all([
        api<any>(`/students${queryString({ class_id: classId, pageSize: 100 })}`),
        api<any>(`/grades${queryString({ class_id: classId, subject_id: subjectId, term, kind, pageSize: 200 })}`),
      ]);
      const map = new Map<number, any>(grades.items.map((grade: any) => [grade.student_id, grade]));
      setRows(
        students.items.map((student: any) => ({
          student_id: student.id,
          full_name: student.full_name,
          grade_id: map.get(student.id)?.id,
          score: map.get(student.id)?.score ?? "",
          published: map.get(student.id)?.is_published ?? false,
        })),
      );
    } catch (error) {
      toast.push((error as Error).message, "error");
    } finally {
      setLoading(false);
    }
  }, [staff, classId, subjectId, term, kind]);

  const loadOwn = useCallback(async () => {
    if (staff) return;
    setLoading(true);
    try {
      const payload = await api<any>(`/grades${queryString({ pageSize: 200 })}`);
      setReadOnlyGrades(payload.items);
    } catch (error) {
      toast.push((error as Error).message, "error");
    } finally {
      setLoading(false);
    }
  }, [staff]);

  useEffect(() => {
    if (staff) loadStaff();
    else loadOwn();
  }, [staff, loadStaff, loadOwn]);

  const save = async (publish: boolean) => {
    setSaving(true);
    try {
      const result = await api<any>("/grades/bulk", {
        method: "POST",
        body: {
          class_id: Number(classId),
          subject_id: Number(subjectId),
          term,
          kind,
          publish,
          records: rows.map((row) => ({ student_id: row.student_id, score: row.score })),
        },
      });
      toast.push(
        `ذخیره شد (${faNumber(result.saved)} نمره)${publish && result.notified ? ` · ${faNumber(result.notified)} اطلاع ارسال شد` : ""}.`,
      );
      loadStaff();
    } catch (error) {
      toast.push((error as Error).message, "error");
    } finally {
      setSaving(false);
    }
  };

  if (!staff) {
    return (
      <div className="space-y-4">
        <h1 className="text-lg font-semibold">نمرات</h1>
        <Card>
          {loading ? (
            <div className="space-y-2 p-4">{[0, 1, 2].map((index) => <Skeleton key={index} className="h-9 w-full" />)}</div>
          ) : readOnlyGrades.length === 0 ? (
            <Empty title="نمره‌ای ثبت نشده است." />
          ) : (
            <table className="w-full">
              <thead>
                <tr className="text-[11px] text-muted">
                  <th className="px-4 py-2 text-right">درس</th>
                  <th className="px-4 py-2 text-right">نوع</th>
                  <th className="px-4 py-2 text-right">نمره</th>
                  <th className="px-4 py-2 text-right">تاریخ</th>
                </tr>
              </thead>
              <tbody>
                {readOnlyGrades.map((grade) => (
                  <tr key={grade.id} className="border-t border-line dark:border-slate-800">
                    <td className="px-4 py-2.5 text-xs">{subjectsById[grade.subject_id] || "—"}</td>
                    <td className="px-4 py-2.5 text-xs">{grade.kind === "final" ? "پایانی" : "مستمر"}</td>
                    <td className="px-4 py-2.5 text-xs font-semibold">{score(grade.score)}</td>
                    <td className="px-4 py-2.5 text-xs">{toJalali(grade.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold">ثبت نمرات</h1>
        <p className="text-xs text-muted">نمرات مستمر و پایانی هر کلاس و درس</p>
      </div>

      <Card className="p-3">
        <div className="grid gap-3 sm:grid-cols-5">
          <Field label="کلاس">
            <Select value={classId} onChange={(event) => setClassId(event.target.value)} className="w-full">
              {(data?.classes || []).map((cls: any) => <option key={cls.id} value={cls.id}>{cls.title}</option>)}
            </Select>
          </Field>
          <Field label="درس">
            <Select value={subjectId} onChange={(event) => setSubjectId(event.target.value)} className="w-full">
              {(data?.subjects || []).map((subject: any) => <option key={subject.id} value={subject.id}>{subject.title}</option>)}
            </Select>
          </Field>
          <Field label="ترم">
            <Select value={term} onChange={(event) => setTerm(event.target.value)} className="w-full">
              <option value="term1">ترم اول</option>
              <option value="term2">ترم دوم</option>
            </Select>
          </Field>
          <Field label="نوع نمره">
            <Select value={kind} onChange={(event) => setKind(event.target.value)} className="w-full">
              <option value="continuous">مستمر</option>
              <option value="final">پایانی</option>
            </Select>
          </Field>
          <div className="flex items-end gap-2">
            <Button className="flex-1" onClick={() => save(false)} disabled={saving}>ذخیره</Button>
            {can("grades.publish") ? (
              <Button variant="soft" className="flex-1" onClick={() => save(true)} disabled={saving}>انتشار</Button>
            ) : null}
          </div>
        </div>
      </Card>

      <Card>
        {loading ? (
          <div className="space-y-2 p-4">{[0, 1, 2, 3].map((index) => <Skeleton key={index} className="h-9 w-full" />)}</div>
        ) : rows.length === 0 ? (
          <Empty title="دانش‌آموزی برای این کلاس ثبت نشده است." />
        ) : (
          <div className="divide-y divide-line dark:divide-slate-800">
            {rows.map((row, index) => (
              <div key={row.student_id} className="flex items-center gap-3 px-4 py-2">
                <span className="min-w-0 flex-1 truncate text-sm">{row.full_name}</span>
                {row.published ? <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] text-emerald-700">منتشر شده</span> : null}
                <Input
                  type="number"
                  min={0}
                  max={20}
                  step={0.25}
                  value={row.score}
                  onChange={(event) => {
                    const value = event.target.value;
                    setRows((prev) => prev.map((item, itemIndex) => (itemIndex === index ? { ...item, score: value } : item)));
                  }}
                  className="w-24 text-center"
                />
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
