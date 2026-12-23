import { useEffect } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { AlertTriangle, ArrowRight } from "lucide-react";
import { formatMoney, platformCan, type CommandCenterOverview } from "@shared/api";
import { Card, ErrorNote, PageHeader, Spinner, StatCard, StatusBadge, formatDate } from "@/components/kit";
import { useAppSelector } from "@/store/hooks";
import { useResource } from "@/store/useResource";

export const REFRESH_MS = 60_000;

function Bars({ rows, a, b, label }: { rows: Array<{ day: string; a: number; b: number }>; a: string; b: string; label: string }) {
  const max = Math.max(1, ...rows.flatMap((r) => [r.a, r.b]));
  return (
    <>
      <div className="gp-bars" role="img" aria-label={`${label}. ${a}: ${rows.reduce((s, r) => s + r.a, 0)}. ${b}: ${rows.reduce((s, r) => s + r.b, 0)}.`}>
        {rows.map((r) => (
          <div key={r.day} className="gp-bar-col" title={`${r.day}: ${a} ${r.a}, ${b} ${r.b}`}>
            <div className="gp-bar-stack"><span className="gp-bar users" style={{ height: `${(r.a / max) * 100}%` }} /><span className="gp-bar tenants" style={{ height: `${(r.b / max) * 100}%` }} /></div>
            <span className="gp-bar-label">{Number(r.day.slice(8))}</span>
          </div>
        ))}
      </div>
      <div className="gp-legend"><span className="users">{a}</span><span className="tenants">{b}</span></div>
    </>
  );
}

export default function Overview() {
  const { t, i18n } = useTranslation();
  const role = useAppSelector((s) => s.auth.user?.platform_role);
  const { data: o, loading, error, reload } = useResource<CommandCenterOverview>("/admin/overview");
  useEffect(() => {
    const id = setInterval(() => document.visibilityState === "visible" && void reload(), REFRESH_MS);
    return () => clearInterval(id);
  }, [reload]);
  const money = platformCan(role, "payments.read");
  const k = o?.kpis;
  const alerts = k
    ? [
        { n: k.failed_7d, key: "failedPosts", to: "/admin/publishing", perm: "publishing.read" as const },
        { n: k.accounts_broken, key: "broken", to: "/admin/tenants", perm: "tenants.read" as const },
        { n: k.past_due, key: "pastDue", to: "/admin/tenants", perm: "payments.read" as const },
        { n: k.ai_failed_7d, key: "aiFailed", to: "/admin/ai", perm: "usage.read" as const },
        { n: k.emails_failed_7d, key: "emailFailed", to: "/admin/emails", perm: "emails.read" as const },
        { n: k.waitlist, key: "waitlist", to: "/admin/waitlist", perm: "waitlist.manage" as const },
      ].filter((a) => a.n > 0 && platformCan(role, a.perm))
    : [];
  const mix = Math.max(1, ...(o?.plan_mix ?? []).map((x) => x.count));
  return (
    <div className="portal-page">
      <PageHeader kicker={t("shell.commandCenter")} title={t("admin.overview.title")} subtitle={t("admin.overview.sub")} />
      <ErrorNote error={error} onRetry={() => void reload()} />
      {loading && !o ? <Spinner label={t("common.loading")} /> : null}
      {o && k ? (
        <div className="grid gap-4">
          <section className="gp-hero" aria-label={t("admin.overview.live")}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold">{t("admin.overview.live")}</h2>
              <ul className="flex flex-wrap gap-x-4 gap-y-2 text-xs">
                {(Object.entries(o.services) as Array<[keyof typeof o.services, boolean]>).map(([s, on]) => (
                  <li key={s} className="inline-flex items-center gap-2"><span className={`gp-light${on ? " is-on" : ""}`} aria-hidden /> {t(`admin.service.${s}`)} <span className="sr-only">{t(on ? "admin.service.on" : "admin.service.off")}</span></li>
                ))}
              </ul>
            </div>
            <div className="gp-hero-grid">
              {([
                ["tenants", k.tenants, t("admin.kpi.newTenants", { count: k.new_tenants_30d })],
                ...(money ? [["mrr", formatMoney(k.mrr_cents), t("admin.kpi.subs", { count: k.subscriptions })] as const] : []),
                ["published", k.published_7d, t("admin.kpi.last7")],
                ["queue", k.queue, t("admin.kpi.queueHint")],
                ["accounts", k.accounts, t("admin.kpi.brokenN", { n: k.accounts_broken })],
                ["credits", k.credits_30d, t("admin.kpi.last30")],
              ] as Array<[string, string | number, string]>).map(([key, v, hint]) => (
                <div key={key} className="gp-hero-kpi"><span>{t(`admin.kpi.${key}`)}</span><strong>{typeof v === "number" ? v.toLocaleString("en-US") : v}</strong><span>{hint}</span></div>
              ))}
            </div>
          </section>
          <Card title={t("admin.overview.attention")}>
            {alerts.length ? (
              <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {alerts.map((a) => <li key={a.key}><Link to={a.to} className="flex min-h-14 items-center gap-3 rounded-xl border border-border p-3 hover:bg-muted"><AlertTriangle size={18} className="shrink-0 text-tangerine" aria-hidden /><span className="flex-1 text-sm">{t(`admin.alert.${a.key}`, { count: a.n })}</span><ArrowRight size={16} aria-hidden /></Link></li>)}
              </ul>
            ) : <p className="gp-muted text-sm">{t("admin.overview.allGood")}</p>}
          </Card>
          <div className="gp-stats">
            <StatCard label={t("admin.kpi.users")} value={k.users} />
            <StatCard label={t("admin.kpi.brands")} value={k.brands} />
            <StatCard label={t("admin.kpi.active")} value={k.active_tenants} tone="green" />
            {money ? <StatCard label={t("admin.kpi.revenue")} value={formatMoney(k.revenue_30d_cents)} hint={t("admin.kpi.last30")} tone="gold" /> : null}
          </div>
          <div className="gp-two-col">
            <Card title={t("admin.overview.signups")}><Bars label={t("admin.overview.signups")} a={t("admin.kpi.users")} b={t("admin.kpi.tenants")} rows={o.signups_by_day.map((d) => ({ day: d.day, a: d.users, b: d.tenants }))} /></Card>
            <Card title={t("admin.overview.publishing")}><Bars label={t("admin.overview.publishing")} a={t("status.published")} b={t("status.failed")} rows={o.publishing_by_day.map((d) => ({ day: d.day, a: d.published, b: d.failed }))} /></Card>
          </div>
          <div className="gp-two-col">
            <Card title={t("admin.overview.plans")}>
              <ul className="gp-hbars">{o.plan_mix.map((x) => <li key={x.plan}><span>{t(`plan.${x.plan}`)}</span><span className="gp-hbar"><span style={{ width: `${(x.count / mix) * 100}%` }} /></span><strong>{x.count}</strong></li>)}</ul>
            </Card>
            <Card title={t("admin.overview.recent")} actions={<Link className="gp-link-btn" to="/admin/tenants">{t("common.viewAll")}</Link>}>
              <ul className="gp-list">{o.recent_tenants.map((x) => <li key={x.id}><Link to={`/admin/tenants?open=${x.id}`} className="min-w-0"><strong>{x.name}</strong><span className="block break-all">{x.owner_email ?? "–"} · {formatDate(x.created_at, i18n.language)}</span></Link><StatusBadge value={x.plan} labelKey={`plan.${x.plan}`} /></li>)}</ul>
            </Card>
          </div>
          {o.recent_audit.length ? (
            <Card title={t("admin.overview.activity")} actions={<Link className="gp-link-btn" to="/admin/audit">{t("common.viewAll")}</Link>}>
              <ul className="gp-list">{o.recent_audit.map((a) => <li key={a.id}><div className="min-w-0"><strong>{a.action}</strong><span className="break-words">{a.actor_email ?? t("admin.system")}{a.tenant_name ? ` · ${a.tenant_name}` : ""} · {formatDate(a.created_at, i18n.language, true)}</span></div></li>)}</ul>
            </Card>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
