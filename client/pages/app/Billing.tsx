import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Check, CreditCard, ExternalLink } from "lucide-react";
import { formatMoney, type BillingOverview, type CreditRow, type PlanInfo } from "@shared/api";
import ServerGrid from "@/components/ServerGrid";
import { Card, ErrorNote, PageHeader, Spinner, StatusBadge, Toast, UsageBar, formatDate } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { useAppDispatch } from "@/store/hooks";
import { fetchMe } from "@/store/slices/authSlice";
import { useResource, useSend } from "@/store/useResource";
import { nav } from "./Accounts";

export default function Billing() {
  const { t, i18n } = useTranslation();
  const dispatch = useAppDispatch();
  const [params, setParams] = useSearchParams();
  const { data: b, loading, error, reload } = useResource<BillingOverview>("/app/billing");
  const { run, busy, error: sendErr } = useSend();
  const [thanks, setThanks] = useState<"active" | "waiting" | null>(null);
  const back = params.get("checkout");
  // Back from Stripe: pull the subscription now instead of waiting for the webhook.
  useEffect(() => {
    if (!back) return;
    setParams({}, { replace: true });
    if (back !== "done") return;
    void (async () => {
      const synced = await run("post", "/app/billing/sync");
      const r = await reload();
      const now = (r as { payload?: BillingOverview } | undefined)?.payload;
      // Only say it's active when it is: Stripe can take a moment, or the check itself can fail.
      setThanks(synced && ["active", "trialing"].includes(now?.subscription_status ?? "") ? "active" : "waiting");
      void dispatch(fetchMe());
    })();
  }, [back]); // eslint-disable-line react-hooks/exhaustive-deps
  const go = async (path: "checkout" | "portal", body?: object) => {
    const r = await run<{ url: string }>("post", `/app/billing/${path}`, body);
    if (r) nav.go(r.url);
  };
  const paying = b && ["active", "past_due", "trialing"].includes(b.subscription_status);
  const features = (p: PlanInfo) => [t("billing.f.brands", { count: p.max_brands }), t("billing.f.accounts", { count: p.max_accounts }), t("billing.f.seats", { count: p.max_seats }), p.max_posts_month ? t("billing.f.posts", { count: p.max_posts_month }) : t("billing.f.postsAll"), t("billing.f.credits", { count: p.monthly_credits })];
  return (
    <div className="portal-page">
      <PageHeader title={t("nav.billing")} subtitle={t("billing.sub")} actions={paying ? <Button variant="outline" disabled={busy} onClick={() => void go("portal")}><CreditCard /> {t("billing.manage")} <ExternalLink /></Button> : null} />
      {thanks === "active" ? <Toast onClose={() => setThanks(null)}>{t("billing.thanks")}</Toast> : null}
      {thanks === "waiting" ? <p className="gp-note mb-4" role="status">{t("billing.waiting")}</p> : null}
      <ErrorNote error={error ?? sendErr} />
      {loading && !b ? <Spinner label={t("common.loading")} /> : null}
      {b ? (
        <div className="grid gap-4">
          <div className="gp-two-col">
            <Card title={t("billing.current")} actions={b.subscription_status !== "none" ? <StatusBadge value={b.cancel_at_period_end ? "canceling" : b.subscription_status} /> : null}>
              <p className="font-display text-3xl">{b.plan.name}</p>
              {b.current_period_end ? <p className="gp-muted text-sm">{t(b.cancel_at_period_end ? "billing.ends" : "billing.renews", { date: formatDate(b.current_period_end, i18n.language) })}</p> : null}
              {b.subscription_status === "past_due" ? <p className="gp-error mt-3">{t("billing.pastDue")}</p> : null}
              {b.plan.plan_key === "enterprise" ? <p className="gp-muted mt-2 text-sm">{t("billing.enterprise")}</p> : null}
              <p className="mt-4 text-sm">{t("billing.credits", { n: b.credits.balance, monthly: b.credits.monthly, extra: b.credits.extra })}</p>
            </Card>
            <Card title={t("billing.usage")}><div className="grid gap-3">{(["brands", "accounts", "seats", "posts"] as const).map((k) => <UsageBar key={k} label={t(`billing.u.${k}`)} used={b.usage[k].used} max={b.usage[k].max} />)}</div></Card>
          </div>
          {!b.payments_ready ? <p className="gp-note">{t("errors.paymentsUnavailable")}</p> : null}
          {b.billing_plan !== "enterprise" ? (
            <div className="grid gap-3 md:grid-cols-3">
              {b.plans.map((p) => {
                const current = p.plan_key === b.billing_plan;
                return (
                  <section key={p.plan_key} className={`gp-card grid content-start gap-3 ${current ? "outline outline-2 outline-brand" : ""}`} aria-label={p.name}>
                    <h2 className="text-lg font-bold">{p.name}</h2>
                    <p><strong className="font-display text-3xl">{formatMoney(p.price_cents, p.currency)}</strong> <span className="gp-muted text-sm">{t("billing.month")}</span></p>
                    <ul className="grid gap-1.5 text-sm">{features(p).map((x) => <li key={x} className="flex gap-2"><Check size={16} className="mt-0.5 shrink-0 text-success" aria-hidden /> {x}</li>)}</ul>
                    {current ? <span className="gp-pill justify-center" aria-current="true">{t("billing.yours")}</span> : p.plan_key === "free" ? null : <Button className="gp-btn-primary" disabled={busy || !b.payments_ready} onClick={() => void go("checkout", { plan: p.plan_key })}>{t("billing.choose", { plan: p.name })}</Button>}
                  </section>
                );
              })}
            </div>
          ) : null}
          <h2 className="mt-4 text-lg font-bold">{t("billing.history")}</h2>
          <ServerGrid<CreditRow>
            grid="credits"
            rowKey={(c) => c.id}
            emptyMessage={t("billing.noHistory")}
            columns={[
              { key: "id", label: t("common.date"), sortable: true, render: (c) => formatDate(c.created_at, i18n.language, true) },
              { key: "reason", label: t("billing.reason"), render: (c) => t(`creditReason.${c.reason}`, { defaultValue: c.reason }) },
              { key: "delta", label: t("aiPage.credits"), sortable: true, render: (c) => <strong className={c.delta < 0 ? "" : "text-success"}>{c.delta > 0 ? `+${c.delta}` : c.delta}</strong> },
              { key: "user_name", label: t("billing.who"), render: (c) => c.user_name ?? "–" },
            ]}
          />
        </div>
      ) : null}
    </div>
  );
}
