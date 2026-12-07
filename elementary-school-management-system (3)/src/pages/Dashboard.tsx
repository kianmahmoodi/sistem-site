import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { faNumber, money, percent, score, toJalali, toJalaliDateTime } from "@/lib/format";
import { Button, Card, Empty, Skeleton, StatCard, Textarea } from "@/components/ui";
import { ChartCard } from "@/components/charts";

function value(card: any) {
  if (card.format === "money") return money(card.value);
  if (card.format === "score") return score(card.value);
  if (card.format === "percent") return percent(card.value);
  return faNumber(card.value);
}

function cell(row: any, column: any) {
  const raw = row[column.key];
  if (column.format === "money") return money(raw);
  if (column.format === "date") return toJalali(raw);
  if (column.format === "datetime") return toJalaliDateTime(raw);
  if (column.format === "score") return score(raw);
  if (column.format === "percent") return percent(raw);
  return raw === null || raw === undefined || raw === "" ? "—" : String(raw);
}

export function Dashboard() {
  const { user, data } = useAuth();
  const [payload, setPayload] = useState<any>(null);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    api("/dashboard").then(setPayload).catch(() => setPayload({ cards: [], charts: [], lists: [] }));
  }, []);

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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold">سلام {user?.full_name}</h1>
          <p className="text-xs text-muted">
            {data?.school?.name || "مدیریت سامانه"} · {data?.roleLabel}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(payload?.quickActions || []).map((action: any) => (
            <Link
              key={action.to}
              to={action.to}
              className="rounded-lg border border-line bg-white px-3 py-1.5 text-xs text-ink hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {action.label}
            </Link>
          ))}
        </div>
      </div>

      {!payload ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((index) => <Skeleton key={index} className="h-24 w-full" />)}
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {payload.cards.map((card: any, index: number) => (
              <StatCard key={index} label={card.label} value={value(card)} hint={card.hint} tone={card.tone} />
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {(payload.charts || []).map((chart: any, index: number) => (
              <ChartCard key={index} title={chart.title} chart={chart} />
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {(payload.lists || []).map((list: any, index: number) => (
              <Card key={index} className="overflow-hidden">
                <h2 className="border-b border-line px-4 py-3 text-sm font-semibold dark:border-slate-800">{list.title}</h2>
                {list.rows?.length ? (
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="text-[11px] text-muted">
                          {list.columns.map((column: any) => (
                            <th key={column.key} className="whitespace-nowrap px-4 py-2 text-right font-medium">{column.label}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {list.rows.map((row: any, rowIndex: number) => (
                          <tr key={rowIndex} className="border-t border-line dark:border-slate-800">
                            {list.columns.map((column: any) => (
                              <td key={column.key} className="whitespace-nowrap px-4 py-2.5 text-xs">{cell(row, column)}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <Empty title={list.empty || "داده‌ای موجود نیست."} />
                )}
              </Card>
            ))}
          </div>
        </>
      )}

      <Card className="p-4">
        <h2 className="text-sm font-semibold">دستیار هوشمند مدرسه</h2>
        <p className="mt-1 text-[11px] text-muted">
          پاسخ‌ها فقط از داده‌های مجاز نقش شما و همین مدرسه ساخته می‌شوند و پیشنهاد هستند، نه تصمیم.
        </p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <Textarea
            className="min-h-10 flex-1"
            placeholder="مثلاً: وضعیت حضور و غیاب این ماه چطور است؟"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
          />
          <Button onClick={ask} disabled={asking} className="sm:self-start">
            {asking ? "در حال تحلیل..." : "بپرس"}
          </Button>
        </div>
        {answer ? (
          <div className="mt-3 whitespace-pre-line rounded-xl bg-slate-50 p-3 text-xs leading-6 text-ink dark:bg-slate-800 dark:text-slate-100">
            {answer}
          </div>
        ) : null}
      </Card>
    </div>
  );
}
