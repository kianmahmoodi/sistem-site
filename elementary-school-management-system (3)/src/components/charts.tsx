import { toJalali } from "@/lib/format";

const COLORS = ["#3B82F6", "#F59E0B", "#16A34A", "#DC2626", "#8B5CF6"];

export type Series = { name: string; values: number[] };

function labelOf(label: string) {
  return /^\d{4}-\d{2}-\d{2}/.test(label) ? toJalali(label) : label;
}

export function Chart({
  labels,
  series,
  height = 176,
}: {
  labels: string[];
  series: Series[];
  height?: number;
}) {
  if (!labels.length) {
    return <div className="flex h-40 items-center justify-center text-xs text-muted">داده‌ای برای نمایش نیست.</div>;
  }

  return (
    <div className="space-y-3">
      <div className="flex items-end gap-2 overflow-x-auto pb-1" style={{ height }}>
        {labels.map((label, index) => (
          <div key={`${label}-${index}`} className="flex min-w-10 flex-1 flex-col items-center gap-1">
            <div className="flex h-full w-full items-end justify-center gap-0.5">
              {series.map((item, s) => {
                const value = Number(item.values[index] || 0);
                const max = Math.max(...series.flatMap((entry) => entry.values.map((v) => Number(v) || 0)), 1);
                const barHeight = Math.max(2, Math.round((value / max) * 100));
                return (
                  <div
                    key={item.name}
                    title={`${item.name}: ${value}`}
                    style={{ height: `${barHeight}%`, backgroundColor: COLORS[s % COLORS.length] }}
                    className="w-full max-w-6 rounded-t transition-all hover:opacity-80"
                  />
                );
              })}
            </div>
            <span className="max-w-16 truncate text-center text-[10px] text-muted" title={labelOf(label)}>
              {labelOf(label)}
            </span>
          </div>
        ))}
      </div>
      {series.length > 1 ? (
        <div className="flex flex-wrap gap-3 pt-1">
          {series.map((item, index) => (
            <span key={item.name} className="flex items-center gap-1 text-[11px] text-muted">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
              {item.name}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function ChartCard({
  title,
  chart,
}: {
  title: string;
  chart?: { labels: string[]; series: Series[]; type?: string };
}) {
  const labels = (chart?.labels || []).map(labelOf);
  const hasData =
    labels.length > 0 && (chart?.series || []).some((item) => item.values.some((value) => Number(value) > 0));
  return (
    <section className="rounded-2xl border border-line bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <h2 className="mb-3 text-sm font-semibold text-ink dark:text-slate-100">{title}</h2>
      {hasData ? (
        <Chart labels={labels} series={chart!.series} />
      ) : (
        <div className="flex h-40 items-center justify-center rounded-xl bg-slate-50 text-xs text-muted dark:bg-slate-800/50">
          داده‌ای برای نمایش نیست
        </div>
      )}
    </section>
  );
}
