import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { money } from "@/lib/format";
import { Skeleton, StatCard } from "@/components/ui";
import { ResourcePage } from "@/pages/ResourcePage";
import { useConfigs } from "@/pages/configs";
import { PayForm } from "@/pages/PayForm";

export function Finance() {
  const { user } = useAuth();
  const configs = useConfigs();
  const canPay = ["finance", "principal", "super_admin"].includes(user?.role || "");
  const [totals, setTotals] = useState<any>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const load = () => {
    api<any>("/finance/summary")
      .then((payload) => setTotals(payload.totals))
      .catch(() => setTotals(null));
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold">امور مالی</h1>
        <p className="text-xs text-muted">شهریه، پرداخت‌ها و هزینه‌های مدرسه</p>
      </div>

      {totals ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="کل صورت‌حساب" value={money(totals.invoiced)} />
          <StatCard label="وصول‌شده" value={money(totals.collected)} tone="success" />
          <StatCard label="مانده مطالبات" value={money(totals.outstanding)} tone="warning" />
          <StatCard label="هزینه‌ها" value={money(totals.expenses)} tone="danger" />
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((index) => <Skeleton key={index} className="h-24 w-full" />)}
        </div>
      )}

      {canPay ? (
        <PayForm
          onPaid={() => {
            setReloadKey((value) => value + 1);
            api("/finance/summary").then((payload) => setTotals(payload)).catch(() => {});
          }}
        />
      ) : null}

      <ResourcePage key={`invoices-${reloadKey}`} config={configs.invoices} />
      {canPay ? <ResourcePage key={`expenses-${reloadKey}`} config={configs.expenses} /> : null}
    </div>
  );
}
