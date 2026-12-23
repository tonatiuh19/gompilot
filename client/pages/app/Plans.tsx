/** Monthly content plans: Claude proposes, the user picks, the picked ideas become drafts on the calendar. */
import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { WandSparkles } from "lucide-react";
import { CREDIT_COSTS, type AiStatus, type ContentPlanRow } from "@shared/api";
import ServerGrid from "@/components/ServerGrid";
import { ErrorNote, Field, PageHeader, StatusBadge, Toast, formatDate } from "@/components/kit";
import { TypeIcon } from "@/components/social/bits";
import { SideDrawer } from "@/components/portal/SideDrawer";
import { Button } from "@/components/ui/button";
import { useBrands, useResource, useSend } from "@/store/useResource";

const nextMonths = () => Array.from({ length: 4 }, (_, i) => { const d = new Date(); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + i, 1)).toISOString().slice(0, 7); });
const monthName = (m: string, lang: string) => new Date(`${m}-15T00:00:00Z`).toLocaleDateString(lang.startsWith("es") ? "es-MX" : "en-US", { month: "long", year: "numeric", timeZone: "UTC" });

export default function Plans() {
  const { t, i18n } = useTranslation();
  const { brands } = useBrands();
  const { data: st, reload } = useResource<AiStatus>("/app/ai/status");
  const months = nextMonths();
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ brand_id: 0, month: new Date().getUTCDate() > 20 ? months[1] : months[0], count: 12, goal: "" });
  const [plan, setPlan] = useState<ContentPlanRow | null>(null);
  const [picked, setPicked] = useState<number[]>([]);
  const [n, setN] = useState(0);
  const [done, setDone] = useState<number | null>(null);
  const { run, busy, error, setError } = useSend();
  const openPlan = (p: ContentPlanRow) => {
    setError(null);
    setPlan(p);
    setPicked(p.items.map((_, i) => i));
  };
  const create = async () => {
    const r = await run<{ plan: ContentPlanRow }>("post", "/app/plans", { ...form, brand_id: form.brand_id || brands[0]?.id });
    void reload();
    if (!r) return;
    setCreating(false);
    setN((x) => x + 1);
    openPlan(r.plan);
  };
  const apply = async () => {
    const r = await run<{ created: number }>("post", `/app/plans/${plan!.id}/apply`, { indexes: picked });
    if (!r) return;
    setPlan(null);
    setDone(r.created);
    setN((x) => x + 1);
  };
  return (
    <div className="portal-page">
      <PageHeader title={t("nav.plans")} subtitle={t("plans.sub")} actions={<Button className="gp-btn-primary" disabled={!brands.length || st?.text === false} onClick={() => { setError(null); setCreating(true); }}><WandSparkles /> {t("plans.new")}</Button>} />
      {st && !st.text ? <p className="gp-note mb-4">{t("ai.textOff")}</p> : null}
      {done !== null ? <Toast onClose={() => setDone(null)}>{t("plans.applied", { count: done })} <Link className="gp-link-btn" to="/app/calendar">{t("dash.openCalendar")}</Link></Toast> : null}
      <ServerGrid<ContentPlanRow>
        grid="plans"
        reloadToken={n}
        rowKey={(p) => p.id}
        onRowClick={openPlan}
        emptyMessage={t("plans.empty")}
        filters={[{ key: "status", label: t("common.status"), options: ["ready", "applied"].map((v) => ({ value: v, label: t(`status.${v}`) })) }]}
        columns={[
          { key: "month", label: t("plans.month"), sortable: true, sticky: true, render: (p) => <strong className="capitalize">{monthName(p.month, i18n.language)}</strong> },
          { key: "brand", label: t("common.brand"), sortable: true, render: (p) => p.brand_name },
          { key: "goal", label: t("plans.goal"), wrap: true, render: (p) => p.goal || "–" },
          { key: "items", label: t("plans.ideas"), render: (p) => p.items.length },
          { key: "status", label: t("common.status"), render: (p) => <StatusBadge value={p.status} /> },
          { key: "id", label: t("common.date"), sortable: true, render: (p) => formatDate(p.created_at, i18n.language) },
        ]}
        mobileCard={(p) => <button type="button" className="gp-mobile-card" onClick={() => openPlan(p)}><div className="gp-mobile-card-top"><strong className="capitalize">{monthName(p.month, i18n.language)}</strong><StatusBadge value={p.status} /></div><span>{p.brand_name} · {t("plans.nIdeas", { count: p.items.length })}</span></button>}
      />
      <SideDrawer open={creating} busy={busy} onClose={() => setCreating(false)} title={t("plans.new")} subtitle={t("plans.newSub")} icon={<WandSparkles size={18} />}>
        <div className="gp-form">
          <Field label={t("common.brand")}><select value={form.brand_id || brands[0]?.id || ""} onChange={(e) => setForm({ ...form, brand_id: Number(e.target.value) })}>{brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>
          <Field label={t("plans.month")}><select value={form.month} onChange={(e) => setForm({ ...form, month: e.target.value })}>{months.map((m) => <option key={m} value={m}>{monthName(m, i18n.language)}</option>)}</select></Field>
          <Field label={t("plans.count", { count: form.count })}><input type="range" min={4} max={31} value={form.count} onChange={(e) => setForm({ ...form, count: Number(e.target.value) })} /></Field>
          <Field label={t("plans.goal")}><textarea rows={3} maxLength={500} value={form.goal} placeholder={t("plans.goalPh")} onChange={(e) => setForm({ ...form, goal: e.target.value })} /></Field>
          <ErrorNote error={error} />
          <Button className="gp-btn-primary" disabled={busy} onClick={() => void create()}>{busy ? t("plans.thinking") : t("plans.generate", { count: CREDIT_COSTS.plan })}</Button>
          <p className="gp-fine">{t("ai.balance", { count: st?.balance ?? 0 })}</p>
        </div>
      </SideDrawer>
      <SideDrawer
        open={Boolean(plan)}
        busy={busy}
        onClose={() => setPlan(null)}
        title={plan ? <span className="capitalize">{monthName(plan.month, i18n.language)}</span> : ""}
        subtitle={plan?.brand_name}
        icon={<WandSparkles size={18} />}
        footer={plan?.status === "ready" ? <Button className="gp-btn-primary" disabled={busy || !picked.length} onClick={() => void apply()}>{t("plans.apply", { n: picked.length })}</Button> : undefined}
      >
        <ErrorNote error={error} />
        <ul className="grid gap-3">
          {plan?.items.map((x, i) => (
            <li key={i} className="rounded-2xl border border-border p-3">
              <label className="flex gap-3">
                <input type="checkbox" className="mt-1 size-5 shrink-0 accent-[hsl(var(--brand))]" disabled={plan.status !== "ready"} checked={picked.includes(i)} onChange={() => setPicked((p) => (p.includes(i) ? p.filter((y) => y !== i) : [...p, i].sort((a, b) => a - b)))} />
                <span className="grid min-w-0 gap-1">
                  <strong className="text-sm">{x.topic}</strong>
                  <span className="gp-muted inline-flex items-center gap-1.5 text-xs"><TypeIcon type={x.post_type} /> {t(`postType.${x.post_type}`)} · {formatDate(x.date, i18n.language)} {x.time}</span>
                  <span className="whitespace-pre-wrap break-words text-sm">{x.caption}</span>
                  {x.visual_brief ? <span className="gp-muted text-xs">{t("plans.visual")}: {x.visual_brief}</span> : null}
                </span>
              </label>
            </li>
          ))}
        </ul>
      </SideDrawer>
    </div>
  );
}
