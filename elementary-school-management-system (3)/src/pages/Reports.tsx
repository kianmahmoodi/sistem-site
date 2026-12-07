import { useEffect, useState } from "react";
import { api, queryString } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { faNumber, money, percent, score } from "@/lib/format";
import { Button, Card, Field, Select, Skeleton, StatCard, Textarea } from "@/components/ui";
import { ChartCard } from "@/components/charts";

export function Reports() {
  const { data } = useAuth();
  const [classId, setClassId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [payload, setPayload] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const result = await api<any>(`/analytics${queryString({ class_id: classId, subject_id: subjectId })}`);
      setPayload(result);
    } catch {
      setPayload({ cards: [], charts: [] });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [classId, subjectId]);

  const ask = async () => {
    if (!question.trim()) return;
    setAsking(true);
    try {
      const result = await api<{ answer: string }>("/ai/ask", { method: "POST", body: { question } });
      setAnswer(result.answer);
    } catch (error) {
      setAnswer((error as Error).message);
    } finally {
      setAsking(false);
    }
  };

  const cardValue = (card: any) => {
    if (card.format === "money") return money(card.value);
    if (card.format === "score") return score(card.value);
    if (card.format === "percent") return percent(card.value);
    return faNumber(card.value);
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold">گزارش‌ها و تحلیل</h1>
        <p className="text-xs text-muted">همه اعداد از نمرات، حضور و تراکنش‌های ثبت‌شده در همین مدرسه محاسبه می‌شوند.</p>
      </div>

      <Card className="p-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="کلاس">
            <Select value={classId} onChange={(event) => setClassId(event.target.value)} className="w-full">
              <option value="">همه کلاس‌ها</option>
              {(data?.classes || []).map((cls: any) => <option key={cls.id} value={cls.id}>{cls.title}</option>)}
            </Select>
          </Field>
          <Field label="درس">
            <Select value={subjectId} onChange={(event) => setSubjectId(event.target.value)} className="w-full">
              <option value="">همه دروس</option>
              {(data?.subjects || []).map((subject: any) => <option key={subject.id} value={subject.id}>{subject.title}</option>)}
            </Select>
          </Field>
        </div>
      </Card>

      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((index) => <Skeleton key={index} className="h-24 w-full" />)}
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {(payload?.cards || []).map((card: any, index: number) => (
              <StatCard key={index} label={card.label} value={cardValue(card)} />
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            {(payload?.charts || []).map((chart: any, index: number) => (
              <ChartCard key={index} title={chart.title} chart={chart} />
            ))}
          </div>
        </>
      )}

      <Card className="p-4">
        <h2 className="text-sm font-semibold">دستیار تحلیل</h2>
        <p className="mt-1 text-[11px] text-muted">پاسخ‌ها فقط از داده‌های مجاز نقش شما ساخته می‌شوند.</p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <Textarea
            className="min-h-10 flex-1"
            placeholder="مثلاً: ضعیف‌ترین درس‌ها کدام‌اند؟"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
          />
          <Button onClick={ask} disabled={asking} className="sm:self-start">
            {asking ? "در حال تحلیل..." : "بپرس"}
          </Button>
        </div>
        {answer ? (
          <div className="mt-3 whitespace-pre-line rounded-xl bg-slate-50 p-3 text-xs leading-6 dark:bg-slate-800">
            {answer}
          </div>
        ) : null}
      </Card>
    </div>
  );
}
