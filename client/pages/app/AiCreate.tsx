/** Generate images, video and edits. Jobs run in a queue; this page follows them until they finish. */
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Coins, Eraser, Film, ImagePlus, Sparkles, WandSparkles, ZoomIn } from "lucide-react";
import { CREDIT_COSTS, type AiJobRow, type AiKind, type AiStatus, type DesignFormat, type MediaRow } from "@shared/api";
import ServerGrid from "@/components/ServerGrid";
import { Card, EmptyState, ErrorNote, Field, PageHeader, Spinner, StatusBadge, formatDate } from "@/components/kit";
import { MediaThumb } from "@/components/social/bits";
import MediaPicker from "@/components/social/MediaPicker";
import { Modal } from "@/components/portal/Modal";
import { Button } from "@/components/ui/button";
import { translateApiError } from "@/lib/api";
import { useBrands, useResource, useSend } from "@/store/useResource";

type Kind = "image" | "video" | "remove_bg" | "upscale";
const KINDS: Array<{ k: Kind; icon: typeof Film }> = [{ k: "image", icon: Sparkles }, { k: "video", icon: Film }, { k: "remove_bg", icon: Eraser }, { k: "upscale", icon: ZoomIn }];
export const POLL_MS = 5000;

export default function AiCreate() {
  const { t, i18n } = useTranslation();
  const { brands, loading: brandsLoading } = useBrands();
  const { data: st, reload: reloadStatus } = useResource<AiStatus>("/app/ai/status");
  const [brandPick, setBrand] = useState(0);
  const brandId = brandPick || brands[0]?.id || 0;
  const [kind, setKind] = useState<Kind>("image");
  const [prompt, setPrompt] = useState("");
  const [format, setFormat] = useState<DesignFormat>("portrait");
  const [style, setStyle] = useState<"photo" | "text">("photo");
  const [source, setSource] = useState<MediaRow | null>(null);
  const [picking, setPicking] = useState(false);
  const [jobId, setJobId] = useState<number | null>(null);
  const [gridKey, setGridKey] = useState(0);
  const { run, busy, error, setError } = useSend();
  const job = useResource<{ job: AiJobRow }>(jobId ? `/app/ai/jobs/${jobId}` : null);
  const j = job.data?.job;
  const running = Boolean(jobId) && (!j || j.status === "queued" || j.status === "running");
  const reloadJob = job.reload;
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => void reloadJob(), POLL_MS);
    return () => clearInterval(id);
  }, [running, reloadJob]);
  useEffect(() => {
    if (j && !running) {
      setGridKey((n) => n + 1);
      void reloadStatus();
    }
  }, [j, running, reloadStatus]);

  const needsImage = kind === "remove_bg" || kind === "upscale";
  const cost = CREDIT_COSTS[kind];
  const start = async () => {
    if (needsImage && !source) return setError("validation.pickImage");
    if (!needsImage && prompt.trim().length < 3) return setError("validation.brief");
    const r = await run<{ job_id: number }>("post", "/app/ai/media", { brand_id: brandId, kind, prompt: prompt.trim(), format, style, media_id: needsImage || kind === "video" ? source?.id ?? null : null });
    if (r) setJobId(r.job_id);
    void reloadStatus();
  };
  const outputs = (x?: AiJobRow | null) => x?.output?.media ?? [];
  const useInPost = (m: MediaRow) => `/app/posts/new?brand=${m.brand_id}&kind=${m.kind}&media=${encodeURIComponent(m.url)}`;

  if (!brands.length) return <div className="portal-page">{brandsLoading ? <Spinner label={t("common.loading")} /> : <EmptyState title={t("brands.none")} body={t("brands.noneBody")} />}</div>;
  return (
    <div className="portal-page">
      <PageHeader title={t("nav.ai")} subtitle={t("aiPage.sub")} actions={<span className="gp-pill"><Coins size={16} aria-hidden /> {t("ai.balance", { count: st?.balance ?? 0 })}</span>} />
      {st && !st.media ? <p className="gp-note mb-4">{t("aiPage.off")}</p> : null}
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Card>
          <div className="gp-form">
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={t("aiPage.what")}>
              {KINDS.map(({ k, icon: Icon }) => (
                <button key={k} type="button" role="radio" aria-checked={kind === k} className="gp-choice" onClick={() => { setKind(k); setError(null); }}>
                  <Icon size={20} className="text-brand" aria-hidden />
                  <strong className="text-sm">{t(`aiKind.${k}`)}</strong>
                  <span className="gp-muted text-xs">{t("ai.cost", { count: CREDIT_COSTS[k as AiKind] })}</span>
                </button>
              ))}
            </div>
            {brands.length > 1 ? <Field label={t("common.brand")}><select value={brandId} onChange={(e) => { setBrand(Number(e.target.value)); setSource(null); }}>{brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field> : null}
            {!needsImage ? (
              <>
                <Field label={t("aiPage.prompt")} hint={t("aiPage.promptHint")}><textarea rows={4} maxLength={2000} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder={t(kind === "video" ? "aiPage.videoPh" : "aiPage.imagePh")} /></Field>
                {/* Videos are always vertical (9:16). */}
                {kind === "image" ? <div className="gp-form-grid grid gap-3">
                  <Field label={t("studio.format")}><select value={format} onChange={(e) => setFormat(e.target.value as DesignFormat)}>{(["portrait", "square", "story"] as const).map((f) => <option key={f} value={f}>{t(`format.${f}`)}</option>)}</select></Field>
                  <Field label={t("aiPage.style")}><select value={style} onChange={(e) => setStyle(e.target.value as "photo" | "text")}><option value="photo">{t("aiPage.photo")}</option><option value="text">{t("aiPage.text")}</option></select></Field>
                </div> : null}
              </>
            ) : null}
            {needsImage || kind === "video" ? (
              <div className="flex flex-wrap items-center gap-3">
                <MediaThumb media={source ? { kind: source.kind, url: source.url } : undefined} className="size-16" />
                <Button type="button" variant="outline" onClick={() => setPicking(true)}><ImagePlus /> {t(source ? "aiPage.changeImage" : needsImage ? "aiPage.pickImage" : "aiPage.firstFrame")}</Button>
              </div>
            ) : null}
            <ErrorNote error={error} />
            <Button className="gp-btn-primary" disabled={busy || running || st?.media === false} onClick={() => void start()}><WandSparkles /> {running ? t("aiPage.working") : t("aiPage.generate", { count: cost })}</Button>
          </div>
        </Card>
        <Card title={t("aiPage.result")}>
          {running ? (
            <div className="grid min-h-64 place-items-center gap-3 text-center" role="status"><Spinner label={t("aiPage.working")} /><p className="gp-muted text-sm">{t(kind === "video" ? "aiPage.waitVideo" : "aiPage.waitImage")}</p></div>
          ) : j?.status === "failed" ? (
            <ErrorNote error={j.error ?? "errors.aiFailed"} />
          ) : outputs(j).length ? (
            <div className="grid gap-3">
              {outputs(j).map((m) => (
                <div key={m.id} className="grid gap-2">
                  {m.kind === "video" ? <video src={m.url} controls playsInline className="w-full rounded-2xl" /> : <img src={m.url} alt={j?.prompt ?? ""} className="w-full rounded-2xl" />}
                  <div className="flex flex-wrap gap-2">
                    <Button asChild><Link to={useInPost(m)}>{t("aiPage.usePost")}</Link></Button>
                    {m.kind === "image" ? <Button asChild variant="outline"><Link to={`/app/studio/new?brand=${m.brand_id}&image=${encodeURIComponent(m.url)}`}>{t("aiPage.openStudio")}</Link></Button> : null}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={<Sparkles size={26} />} title={t("aiPage.nothing")} body={t("aiPage.nothingBody")} />
          )}
        </Card>
      </div>
      <h2 className="mb-2 mt-8 text-lg font-bold">{t("aiPage.history")}</h2>
      <ServerGrid<AiJobRow>
        grid="jobs"
        reloadToken={gridKey}
        rowKey={(x) => x.id}
        emptyMessage={t("aiPage.noHistory")}
        filters={[
          { key: "kind", label: t("aiPage.what"), options: (Object.keys(CREDIT_COSTS) as AiKind[]).map((v) => ({ value: v, label: t(`aiKind.${v}`) })) },
          { key: "status", label: t("common.status"), options: ["queued", "running", "succeeded", "failed"].map((v) => ({ value: v, label: t(`status.${v}`) })) },
        ]}
        columns={[
          { key: "prompt", label: t("aiPage.prompt"), sticky: true, render: (x) => <span className="flex max-w-80 items-center gap-3"><MediaThumb media={outputs(x)[0]} /><span className="truncate">{x.prompt || t(`aiKind.${x.kind}`)}</span></span> },
          { key: "kind", label: t("aiPage.what"), render: (x) => t(`aiKind.${x.kind}`) },
          { key: "status", label: t("common.status"), render: (x) => <span title={x.error ? translateApiError(t, x.error) : undefined}><StatusBadge value={x.status} /></span> },
          { key: "credits", label: t("aiPage.credits"), sortable: true },
          { key: "id", label: t("common.date"), sortable: true, render: (x) => formatDate(x.created_at, i18n.language, true) },
        ]}
        mobileCard={(x) => <div className="flex items-center gap-3 p-2"><MediaThumb media={outputs(x)[0]} /><span className="min-w-0 flex-1"><span className="block truncate font-semibold">{x.prompt || t(`aiKind.${x.kind}`)}</span><span className="gp-muted text-xs">{t(`aiKind.${x.kind}`)} · {formatDate(x.created_at, i18n.language)}</span></span><StatusBadge value={x.status} /></div>}
      />
      <Modal open={picking} titleKey="editor.pick" onClose={() => setPicking(false)}>
        <MediaPicker brandId={brandId} selected={source ? [source.url] : []} onToggle={(m) => { if (m.kind === "image") { setSource(m); setPicking(false); } }} />
      </Modal>
    </div>
  );
}
