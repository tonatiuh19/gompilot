import { Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { AlertTriangle, CalendarClock, CheckCircle2, Circle, CircleCheck, Clock, Coins, PenSquare, Rocket } from "lucide-react";
import { tenantCan, type DashboardResponse, type PostRow } from "@shared/api";
import { Card, EmptyState, ErrorNote, PageHeader, Spinner, StatCard, StatusBadge, formatDate } from "@/components/kit";
import { MediaThumb, PostNetworks } from "@/components/social/bits";
import { Button } from "@/components/ui/button";
import { useAppSelector } from "@/store/hooks";
import { useMembership, useResource } from "@/store/useResource";
import { weekdayName } from "@/lib/time";

export function PostLine({ post }: { post: PostRow }) {
  const { t, i18n } = useTranslation();
  return (
    <Link to={`/app/posts/${post.id}`} className="flex min-h-14 items-center gap-3 rounded-xl p-2 hover:bg-muted">
      <MediaThumb media={post.media[0]} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{post.caption || t("posts.noCaption")}</span>
        <span className="gp-muted flex flex-wrap items-center gap-x-2 text-xs">
          <PostNetworks post={post} /> {post.brand_name} · {post.scheduled_at ? formatDate(post.scheduled_at, i18n.language, true, post.brand_timezone) : t("posts.noDate")}
        </span>
      </span>
      <StatusBadge value={post.status} />
    </Link>
  );
}

export default function Dashboard() {
  const { t, i18n } = useTranslation();
  const m = useMembership();
  const user = useAppSelector((s) => s.auth.user);
  const { data: d, loading, error, reload } = useResource<DashboardResponse>("/app/dashboard");
  const skipped = Number((useLocation().state as { invites_skipped?: number } | null)?.invites_skipped ?? 0);
  const write = tenantCan(m?.role, "posts.write");
  const manage = tenantCan(m?.role, "accounts.connect");
  const steps = d
    ? ([["brand", "/app/brands"], ["account", "/app/accounts"], ["post", "/app/posts/new"], ["team", "/app/team"]] as const).map(([k, to]) => ({ k, to, done: d.checklist[k] }))
    : [];
  const maxDay = Math.max(1, ...(d?.week ?? []).map((x) => x.count));
  return (
    <div className="portal-page">
      <PageHeader
        kicker={m?.tenant_name}
        title={t("dash.hello", { name: (user?.full_name || "").split(" ")[0] || t("dash.there") })}
        subtitle={t("dash.sub")}
        actions={write ? <Button asChild className="gp-btn-primary"><Link to="/app/posts/new"><PenSquare /> {t("nav.newPost")}</Link></Button> : null}
      />
      <ErrorNote error={error} onRetry={() => void reload()} />
      {skipped ? <p className="gp-note mb-4" role="status">{t("dash.invitesSkipped", { count: skipped })} <Link className="gp-link-btn" to="/app/billing">{t("dash.seePlans")}</Link></p> : null}
      {loading && !d ? <Spinner label={t("common.loading")} /> : null}
      {d ? (
        <div className="grid gap-4">
          {manage && steps.some((s) => !s.done) ? (
            <Card title={<span className="inline-flex items-center gap-2"><Rocket size={18} aria-hidden /> {t("dash.setup")}</span>} actions={<span className="gp-muted text-sm">{t("dash.setupDone", { n: steps.filter((s) => s.done).length, total: steps.length })}</span>}>
              <ul className="grid gap-2 sm:grid-cols-2">
                {steps.map((s) => (
                  <li key={s.k}>
                    <Link to={s.to} className="flex min-h-14 items-center gap-3 rounded-xl border border-border p-3 hover:bg-muted">
                      {s.done ? <CircleCheck className="shrink-0 text-success" aria-label={t("dash.done")} /> : <Circle className="shrink-0 text-muted-foreground" aria-label={t("dash.todo")} />}
                      <span>
                        <strong className="block text-sm">{t(`dash.step.${s.k}`)}</strong>
                        <span className="gp-muted text-xs">{t(`dash.stepSub.${s.k}`)}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
          <div className="gp-stats">
            <StatCard label={t("dash.kpi.scheduled")} value={d.kpis.scheduled} icon={<CalendarClock size={18} />} tone="green" />
            <StatCard label={t("dash.kpi.pending")} value={d.kpis.pending} icon={<Clock size={18} />} tone="gold" />
            <StatCard label={t("dash.kpi.published")} value={d.kpis.published_30d} hint={t("dash.kpi.last30")} icon={<CheckCircle2 size={18} />} />
            <StatCard label={t("dash.kpi.failed")} value={d.kpis.failed} icon={<AlertTriangle size={18} />} tone={d.kpis.failed ? "red" : "default"} />
            {write ? <StatCard label={t("dash.kpi.credits")} value={d.kpis.credits} icon={<Coins size={18} />} /> : null}
          </div>
          {d.attention.accounts.length || d.attention.failed.length ? (
            <Card title={t("dash.attention")}>
              {d.attention.accounts.map((a) => (
                <Link key={a.id} to="/app/accounts" className="flex min-h-12 items-center gap-3 rounded-xl p-2 hover:bg-muted">
                  <AlertTriangle size={18} className="shrink-0 text-destructive" aria-hidden />
                  <span className="min-w-0 flex-1">{t("dash.reconnect", { name: a.username ? `@${a.username}` : a.name })}</span>
                </Link>
              ))}
              {d.attention.failed.map((p) => <PostLine key={p.id} post={p} />)}
            </Card>
          ) : null}
          <div className="gp-two-col">
            <Card title={t("dash.upcoming")} actions={<Link className="gp-link-btn" to="/app/calendar">{t("dash.openCalendar")}</Link>}>
              {d.upcoming.length ? d.upcoming.map((p) => <PostLine key={p.id} post={p} />) : <EmptyState title={t("dash.noUpcoming")} body={t("dash.noUpcomingBody")} />}
            </Card>
            <Card title={t("dash.week")}>
              <div className="gp-bars" role="img" aria-label={d.week.map((x) => `${x.day}: ${x.count}`).join(", ")}>
                {d.week.map((x) => (
                  <div key={x.day} className="gp-bar-col">
                    <strong className="text-xs">{x.count || ""}</strong>
                    <div className="gp-bar-stack"><span className="gp-bar users" style={{ height: `${(x.count / maxDay) * 100}%` }} /></div>
                    <span className="gp-bar-label">{weekdayName(new Date(`${x.day}T00:00:00Z`).getUTCDay(), i18n.language)}</span>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      ) : null}
    </div>
  );
}
