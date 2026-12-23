import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Sparkles } from "lucide-react";
import { CREDIT_COSTS, type AiStatus, type AiTextMode } from "@shared/api";
import { ErrorNote } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { useResource, useSend } from "@/store/useResource";

const MODES: AiTextMode[] = ["caption", "variants", "hooks", "hashtags", "rewrite"];

/** Claude writes in the brand's voice. One credit per request, refunded by the server when it fails. */
export default function AiCaption({ brandId, text, onUse }: { brandId: number; text: string; onUse: (text: string, mode: AiTextMode) => void }) {
  const { t } = useTranslation();
  const { data: st, reload } = useResource<AiStatus>("/app/ai/status");
  const [mode, setMode] = useState<AiTextMode>("caption");
  const [brief, setBrief] = useState("");
  const [options, setOptions] = useState<string[]>([]);
  const { run, busy, error, setError } = useSend();
  const usesText = mode !== "caption";
  const go = async () => {
    // With a caption already written, that is what gets rewritten; what's typed here says how.
    const base = usesText ? text.trim() : "";
    const source = (base || brief.trim()).slice(0, 3000);
    if (source.length < 3) return setError("validation.brief");
    const r = await run<{ options: string[] }>("post", "/app/ai/text", { brand_id: brandId, mode, brief: source, ...(base && brief.trim() ? { instruction: brief.trim().slice(0, 500) } : {}) });
    if (r) setOptions(r.options);
    void reload();
  };
  if (st && !st.text) return <p className="gp-muted text-sm">{t("ai.textOff")}</p>;
  return (
    <div className="grid gap-3 rounded-2xl border border-border bg-accent/50 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong className="inline-flex items-center gap-2 text-sm"><Sparkles size={16} className="text-magenta" aria-hidden /> {t("ai.writeWith")}</strong>
        <span className="gp-muted text-xs">{t("ai.balance", { count: st?.balance ?? 0 })}</span>
      </div>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("ai.mode")}>
        {MODES.map((m) => <button key={m} type="button" role="radio" aria-checked={mode === m} className="gp-pill" onClick={() => setMode(m)}>{t(`ai.modes.${m}`)}</button>)}
      </div>
      <div className="gp-field">
        <textarea rows={2} aria-label={t("ai.brief")} placeholder={t(usesText ? "ai.briefFromText" : "ai.briefPh")} value={brief} maxLength={3000} onChange={(e) => setBrief(e.target.value)} />
      </div>
      <ErrorNote error={error} />
      <Button type="button" variant="outline" disabled={busy} onClick={() => void go()} className="justify-self-start">
        <Sparkles /> {busy ? t("ai.writing") : t("ai.write", { count: CREDIT_COSTS.caption })}
      </Button>
      {options.map((o, i) => (
        <div key={i} className="grid gap-2 rounded-xl border border-border bg-card p-3">
          <p className="whitespace-pre-wrap break-words text-sm">{o}</p>
          <button type="button" className="gp-link-btn justify-self-start" onClick={() => onUse(o, mode)}>{t(mode === "hashtags" ? "ai.append" : "ai.use")}</button>
        </div>
      ))}
    </div>
  );
}
