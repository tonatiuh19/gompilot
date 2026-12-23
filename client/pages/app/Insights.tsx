import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ExternalLink } from "lucide-react";
import type { InsightsResponse, SocialStatus } from "@shared/api";
import { Card, EmptyState, ErrorNote, PageHeader, Spinner, StatCard, formatDate } from "@/components/kit";
import { BrandFilter, NetworkIcon } from "@/components/social/bits";
import { weekdayName } from "@/lib/time";
import { useBrands, useResource } from "@/store/useResource";

export default function Insights() {
  const { t, i18n } = useTranslation();
  const { brands } = useBrands();
  const [brand, setBrand] = useState("all");
  const [days, setDays] = useState(30);
  const status = useResource<{ status: SocialStatus; insights: boolean }>("/app/status");
  const { data: d, loading, error, reload } = useResource<InsightsResponse>("/app/insights", { days, brand: brand === "all" ? undefined : brand });
  const num = (n: number) => n.toLocaleString(i18n.language.startsWith("es") ? "es-MX" : "en-US");
  const change = (now: number, before: number) => (before ? t("insights.vs", { pct: `${now >= before ? "+" : ""}${Math.round(((now - before) / before) * 100)}%` }) : t("insights.noPrev"));
  const max = Math.max(1, ...(d?.daily ?? []).map((x) => x.reach));
  return (
    <div className="portal-page">
      <PageHeader title={t("nav.insights")} subtitle={t("insights.sub")} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="gp-seg" role="radiogroup" aria-label={t("insights.range")}>
          {[7, 30, 90].map((n) => <button key={n} type="button" role="radio" aria-checked={days === n} className={days === n ? "is-on" : ""} onClick={() => setDays(n)}>{t("common.days", { n })}</button>)}
        </div>
        <BrandFilter brands={brands} value={brand} onChange={setBrand} />
        {loading ? <Spinner /> : null}
      </div>
      {status.data && !status.data.insights ? <p className="gp-note mb-4">{t("insights.off")}</p> : null}
      <ErrorNote error={error} onRetry={() => void reload()} />
      {d ? (
        <div className="grid gap-4">
          <div className="gp-stats">
            <StatCard label={t("insights.reach")} value={num(d.totals.reach)} hint={change(d.totals.reach, d.previous.reach)} tone="green" />
            <StatCard label={t("insights.views")} value={num(d.totals.views)} hint={change(d.totals.views, d.previous.views)} />
            <StatCard label={t("insights.interactions")} value={num(d.totals.interactions)} hint={change(d.totals.interactions, d.previous.interactions)} tone="gold" />
            <StatCard label={t("insights.posts")} value={num(d.totals.posts)} hint={change(d.totals.posts, d.previous.posts)} />
            <StatCard label={t("insights.followers")} value={num(d.totals.followers)} />
          </div>
          <Card title={t("insights.daily")}>
            {d.daily.some((x) => x.reach > 0) ? (
              <div className="table-scroll"><div className="gp-bars" role="img" aria-label={t("insights.dailyAlt", { max: num(max) })} style={{ minWidth: d.daily.length * 22 }}>
                {d.daily.map((x) => <div key={x.day} className="gp-bar-col" title={`${formatDate(x.day, i18n.language)}: ${num(x.reach)}`}><div className="gp-bar-stack"><span className="gp-bar users" style={{ height: `${(x.reach / max) * 100}%` }} /></div><span className="gp-bar-label">{Number(x.day.slice(8))}</span></div>)}
              </div></div>
            ) : <EmptyState title={t("insights.empty")} body={t("insights.emptyBody")} />}
          </Card>
          <div className="gp-two-col">
            <Card title={t("insights.top")}>
              {d.top_posts.length ? (
                <ol className="gp-list">
                  {d.top_posts.map((p) => (
                    <li key={`${p.post_id}-${p.network}`}>
                      <div className="min-w-0"><strong className="flex items-center gap-2"><NetworkIcon network={p.network} /> <span className="truncate">{p.caption || t("posts.noCaption")}</span></strong><span>{t("insights.topLine", { reach: num(p.reach), count: p.interactions })}</span></div>
                      {p.permalink ? <a href={p.permalink} target="_blank" rel="noreferrer" className="pf-icon-btn" aria-label={t("editor.open")}><ExternalLink size={16} /></a> : null}
                    </li>
                  ))}
                </ol>
              ) : <p className="gp-muted text-sm">{t("insights.noTop")}</p>}
            </Card>
            <Card title={t("insights.best")}>
              {d.best_times.length ? (
                <ol className="gp-list">
                  {d.best_times.map((b) => <li key={`${b.weekday}-${b.hour}`}><div><strong className="capitalize">{weekdayName(b.weekday, i18n.language, "long")} {String(b.hour).padStart(2, "0")}:00</strong><span>{t("insights.bestLine", { score: b.score, count: b.posts })}</span></div></li>)}
                </ol>
              ) : <p className="gp-muted text-sm">{t("insights.noBest")}</p>}
            </Card>
          </div>
        </div>
      ) : null}
    </div>
  );
}
