import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Building2, Plus, X } from "lucide-react";
import type { BrandRow, Locale } from "@shared/api";
import { Card, EmptyState, ErrorNote, Field, PageHeader, Spinner, StatusBadge } from "@/components/kit";
import { SideDrawer } from "@/components/portal/SideDrawer";
import { Button } from "@/components/ui/button";
import { browserTimezone, timezones } from "@/lib/time";
import { useBrands, useSend } from "@/store/useResource";

type Form = Pick<BrandRow, "name" | "timezone" | "language" | "require_approval" | "weekly_goal" | "kit"> & { id: number | null; industry: string };
const toForm = (b?: BrandRow): Form => (b ? { id: b.id, name: b.name, industry: b.industry ?? "", timezone: b.timezone, language: b.language, require_approval: b.require_approval, weekly_goal: b.weekly_goal, kit: b.kit } : { id: null, name: "", industry: "", timezone: browserTimezone(), language: "en", require_approval: false, weekly_goal: 3, kit: { colors: [], voice: "", audience: "", avoid: "", logo_url: null, font: null } });

export function ColorList({ colors, onChange, max = 8 }: { colors: string[]; onChange: (c: string[]) => void; max?: number }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap gap-2">
      {colors.map((c, i) => (
        <span key={i} className="inline-flex items-center gap-1 rounded-xl border border-border p-1">
          <input type="color" className="gp-swatch p-0" value={c} aria-label={t("brands.colorN", { n: i + 1 })} onChange={(e) => onChange(colors.map((x, n) => (n === i ? e.target.value : x)))} />
          <button type="button" className="grid size-8 place-items-center" aria-label={t("brands.removeColor", { n: i + 1 })} onClick={() => onChange(colors.filter((_, n) => n !== i))}><X size={14} /></button>
        </span>
      ))}
      {colors.length < max ? <button type="button" className="gp-pill" onClick={() => onChange([...colors, ["#0c8097", "#f5269b", "#f97a10", "#17875b"][colors.length % 4]])}><Plus size={15} /> {t("brands.addColor")}</button> : null}
    </div>
  );
}

export default function Brands() {
  const { t } = useTranslation();
  const { all, loading, error, reload } = useBrands();
  const [f, setF] = useState<Form | null>(null);
  const { run, busy, error: sendErr, setError } = useSend();
  const kit = (p: Partial<BrandRow["kit"]>) => setF((x) => x && { ...x, kit: { ...x.kit, ...p } });
  const current = all.find((b) => b.id === f?.id);
  const submit = async (extra: object = {}) => {
    if (!f) return;
    const { id, ...body } = f;
    if (await run(id ? "patch" : "post", id ? `/app/brands/${id}` : "/app/brands", { ...body, ...extra })) {
      setF(null);
      void reload();
    }
  };
  const open = (b?: BrandRow) => {
    setError(null);
    setF(toForm(b));
  };
  return (
    <div className="portal-page">
      <PageHeader title={t("nav.brands")} subtitle={t("brands.sub")} actions={<Button className="gp-btn-primary" onClick={() => open()}><Plus /> {t("brands.add")}</Button>} />
      <ErrorNote error={error} onRetry={() => void reload()} />
      {loading && !all.length ? <Spinner label={t("common.loading")} /> : null}
      {!loading && !all.length ? <EmptyState icon={<Building2 size={26} />} title={t("brands.none")} body={t("brands.noneBody")} /> : null}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {all.map((b) => (
          <button key={b.id} type="button" className="gp-choice" onClick={() => open(b)}>
            <span className="flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl font-bold text-white" style={{ background: b.kit.colors[0] ?? "hsl(var(--brand))" }} aria-hidden>{b.name[0]?.toUpperCase()}</span>
              <strong className="min-w-0 flex-1 truncate">{b.name}</strong>
              {b.status === "archived" ? <StatusBadge value="archived" /> : null}
            </span>
            <span className="gp-muted text-sm">{t("brands.line", { accounts: b.account_count, scheduled: b.scheduled_count, pending: b.pending_count })}</span>
          </button>
        ))}
      </div>
      <SideDrawer
        open={Boolean(f)}
        busy={busy}
        onClose={() => setF(null)}
        title={f?.id ? t("brands.edit") : t("brands.add")}
        icon={<Building2 size={18} />}
        footer={
          <div className="flex flex-wrap gap-2">
            <Button className="gp-btn-primary" disabled={busy || (f?.name.trim().length ?? 0) < 2} onClick={() => void submit()}>{busy ? t("common.saving") : t("common.save")}</Button>
            {current ? <Button variant="outline" disabled={busy} onClick={() => void submit({ status: current.status === "active" ? "archived" : "active" })}>{t(current.status === "active" ? "brands.archive" : "brands.restore")}</Button> : null}
          </div>
        }
      >
        {f ? (
          <div className="gp-form">
            <ErrorNote error={sendErr} />
            <Field label={t("brands.name")}><input value={f.name} maxLength={120} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
            <Field label={t("brands.industry")}><input value={f.industry} maxLength={80} onChange={(e) => setF({ ...f, industry: e.target.value })} /></Field>
            <Field label={t("brands.timezone")}><select value={f.timezone} onChange={(e) => setF({ ...f, timezone: e.target.value })}>{timezones(f.timezone).map((z) => <option key={z}>{z}</option>)}</select></Field>
            <Field label={t("brands.language")}><select value={f.language} onChange={(e) => setF({ ...f, language: e.target.value as Locale })}><option value="en">English</option><option value="es">Español</option></select></Field>
            <Field label={t("brands.goal")}><input type="number" min={1} max={21} value={f.weekly_goal} onChange={(e) => setF({ ...f, weekly_goal: Math.min(21, Math.max(1, Number(e.target.value) || 1)) })} /></Field>
            <label className="gp-switch"><input type="checkbox" checked={f.require_approval} onChange={(e) => setF({ ...f, require_approval: e.target.checked })} /><span>{t("brands.approval")}</span></label>
            <Card title={t("brands.kit")}>
              <div className="gp-form">
                <ColorList colors={f.kit.colors} onChange={(colors) => kit({ colors })} />
                <Field label={t("brands.voice")}><textarea rows={3} maxLength={1000} value={f.kit.voice} placeholder={t("brands.voicePh")} onChange={(e) => kit({ voice: e.target.value })} /></Field>
                <Field label={t("brands.audience")}><textarea rows={2} maxLength={1000} value={f.kit.audience} placeholder={t("brands.audiencePh")} onChange={(e) => kit({ audience: e.target.value })} /></Field>
                <Field label={t("brands.avoid")}><textarea rows={2} maxLength={1000} value={f.kit.avoid} placeholder={t("brands.avoidPh")} onChange={(e) => kit({ avoid: e.target.value })} /></Field>
              </div>
            </Card>
          </div>
        ) : null}
      </SideDrawer>
    </div>
  );
}
