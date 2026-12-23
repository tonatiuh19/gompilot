import { useState } from "react";
import { useTranslation } from "react-i18next";
import { formatMoney, platformCan, type PlanInfo } from "@shared/api";
import { Card, ErrorNote, Field, PageHeader, Spinner, StatusBadge } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { useAppSelector } from "@/store/hooks";
import { useResource, useSend } from "@/store/useResource";

const LIMITS = ["max_brands", "max_accounts", "max_seats", "max_posts_month", "monthly_credits"] as const;

function PlanCard({ plan, canWrite, onSaved }: { plan: PlanInfo; canWrite: boolean; onSaved: () => void }) {
  const { t } = useTranslation();
  const [f, setF] = useState(() => ({ ...Object.fromEntries(LIMITS.map((k) => [k, String(plan[k])])), stripe_price_id: plan.stripe_price_id ?? "" }) as Record<(typeof LIMITS)[number] | "stripe_price_id", string>);
  const [ok, setOk] = useState(false);
  const { run, busy, error } = useSend();
  const paid = plan.price_cents > 0;
  return (
    <Card title={plan.name} actions={plan.is_public ? null : <StatusBadge value="enterprise" labelKey="admin.plans.hidden" />}>
      <p className="mb-3"><strong className="font-display text-2xl">{plan.plan_key === "enterprise" ? t("admin.plans.custom") : formatMoney(plan.price_cents, plan.currency)}</strong></p>
      <fieldset disabled={!canWrite || busy} className="gp-form">
        <div className="gp-form-grid grid gap-3">
          {LIMITS.map((k) => <Field key={k} label={t(`admin.plans.${k}`)}><input type="number" min={0} value={f[k]} onChange={(e) => { setOk(false); setF({ ...f, [k]: e.target.value }); }} /></Field>)}
        </div>
        {paid ? <Field label={t("admin.plans.price")} hint={t("admin.plans.priceHint")}><input value={f.stripe_price_id} placeholder="price_…" onChange={(e) => setF({ ...f, stripe_price_id: e.target.value.trim() })} /></Field> : null}
      </fieldset>
      <ErrorNote error={error} />
      {canWrite ? <Button className="mt-3" variant="outline" disabled={busy} onClick={() => void run("patch", `/admin/plans/${plan.plan_key}`, { ...Object.fromEntries(LIMITS.map((k) => [k, Math.max(0, Math.floor(Number(f[k]) || 0))])), ...(paid ? { stripe_price_id: f.stripe_price_id || null } : {}) }).then((r) => { if (r) { setOk(true); onSaved(); } })}>{ok ? t("common.saved") : t("common.save")}</Button> : null}
    </Card>
  );
}

export default function PlansAdmin() {
  const { t } = useTranslation();
  const canWrite = platformCan(useAppSelector((s) => s.auth.user?.platform_role), "plans.write");
  const { data, loading, error, reload } = useResource<{ items: PlanInfo[] }>("/admin/plans");
  return (
    <div className="portal-page">
      <PageHeader kicker={t("shell.commandCenter")} title={t("admin.nav.plans")} subtitle={t("admin.plans.sub")} />
      <ErrorNote error={error} />
      {loading && !data ? <Spinner label={t("common.loading")} /> : null}
      <div className="grid gap-4 md:grid-cols-2">{data?.items.map((p) => <PlanCard key={p.plan_key} plan={p} canWrite={canWrite} onSaved={() => void reload()} />)}</div>
    </div>
  );
}
