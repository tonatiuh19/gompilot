import { useEffect, useReducer, useRef, useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type Konva from "konva";
import { ArrowDown, ArrowUp, Circle, Copy, Download, ImagePlus, Redo2, Save, Send, Square, Trash2, Type, Undo2 } from "lucide-react";
import { DESIGN_SIZES, type DesignDoc, type DesignFormat, type DesignLayer, type DesignRow } from "@shared/api";
import { Card, EmptyState, ErrorNote, Field, PageHeader, Spinner, Toast } from "@/components/kit";
import MediaPicker from "@/components/social/MediaPicker";
import { Modal } from "@/components/portal/Modal";
import { Button } from "@/components/ui/button";
import Canvas, { exportJpeg } from "@/studio/Canvas";
import { FONTS, duplicateLayer, fromTemplate, history, imageLayer, moveLayer, patchLayer, removeLayer, resizeDoc, shapeLayer, textLayer, TEMPLATES, type TemplateKey } from "@/studio/doc";
import { useAppDispatch } from "@/store/hooks";
import { uploadMedia } from "@/store/slices/resourceSlice";
import { useBrands, useResource, useSend } from "@/store/useResource";
import { forgetUnsaved, readUnsaved, useKeepUnsaved, useUnsavedKey } from "@/lib/unsaved";
import { Restored } from "@/components/portal/Restored";

export default function StudioEditor() {
  const { id } = useParams();
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const isNew = !id || id === "new";
  const { brands, loading } = useBrands();
  const { fresh: data, error, reload } = useResource<{ design: DesignRow & { doc: DesignDoc } }>(isNew ? null : `/app/designs/${id}`);
  const [round, setRound] = useState(0);
  const again = () => setRound((n) => n + 1);
  if ((loading && !brands.length) || (!isNew && !data)) return <div className="portal-page">{error ? <ErrorNote error={error} onRetry={() => void reload()} /> : <Spinner label={t("common.loading")} />}</div>;
  if (!brands.length) return <div className="portal-page"><EmptyState title={t("brands.none")} body={t("brands.noneBody")} /></div>;
  if (!isNew) return <Editor key={`${id}-${round}`} design={data!.design} startOver={again} loadLatest={async () => { await reload(); again(); }} />;
  const brand = brands.find((b) => b.id === Number(params.get("brand"))) ?? brands[0];
  const format = (["square", "portrait", "story"].includes(params.get("format") ?? "") ? params.get("format") : "portrait") as DesignFormat;
  const tpl = (TEMPLATES as readonly string[]).includes(params.get("template") ?? "") ? (params.get("template") as TemplateKey) : "blank";
  const doc = fromTemplate(tpl, format, brand.kit.colors, { headline: t("studio.tpl.headline"), body: t("studio.tpl.body"), offer: t("studio.tpl.offer"), quote: t("studio.tpl.quote"), brand: brand.name });
  return <Editor key={`new-${brand.id}-${round}`} design={{ id: 0, revision: 0, brand_id: brand.id, name: t("studio.untitled"), doc }} addImage={params.get("image")} startOver={again} />;
}

function Editor({ design, addImage, startOver, loadLatest }: { design: { id: number; revision: number; brand_id: number; name: string; doc: DesignDoc }; addImage?: string | null; startOver: () => void; loadLatest?: () => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { brands } = useBrands();
  const brand = brands.find((b) => b.id === design.brand_id);
  const [params] = useSearchParams();
  const keep = useUnsavedKey(`design:${design.id || `new?${params}`}`);
  /** What the server has: moves forward with every save. */
  const [base, setBase] = useState({ revision: design.revision, name: design.name, doc: design.doc });
  const [restored, setRestored] = useState(() => readUnsaved<{ name: string; doc: DesignDoc }>(keep, design.revision));
  const [{ doc, past, future }, act] = useReducer(history, { past: [], doc: restored?.doc ?? design.doc, future: [] });
  const [name, setName] = useState(restored?.name ?? design.name);
  useKeepUnsaved(keep, base.revision, { name, doc }, doc !== base.doc || name !== base.name);
  const [sel, setSel] = useState<string | null>(null);
  const [guides, setGuides] = useState(true);
  const [picking, setPicking] = useState(false);
  const [working, setWorking] = useState(false);
  const [saved, setSaved] = useState(Boolean((useLocation().state as { saved?: boolean } | null)?.saved));
  const stage = useRef<Konva.Stage>(null);
  const { run, busy, error, setError } = useSend();
  const layer = doc.layers.find((l) => l.id === sel) ?? null;
  const set = (d: DesignDoc) => act({ type: "set", doc: d });
  const add = (l: DesignLayer) => {
    set({ ...doc, layers: [...doc.layers, l] });
    setSel(l.id);
  };
  const patch = (p: Partial<DesignLayer>) => layer && set(patchLayer(doc, layer.id, p));
  const swatches = [...new Set([...(brand?.kit.colors ?? []), "#111133", "#ffffff"])];

  const placeImage = (src: string) => {
    const img = new window.Image();
    img.onload = () => {
      const { w, h } = DESIGN_SIZES[doc.format];
      const k = Math.min(w / img.width, h / img.height);
      add(imageLayer(src, Math.round(img.width * k), Math.round(img.height * k), { x: Math.round((w - img.width * k) / 2), y: Math.round((h - img.height * k) / 2) }));
    };
    img.src = src;
  };
  useEffect(() => {
    if (addImage && !restored) placeImage(addImage);
  }, [addImage]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement)?.tagName)) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        act({ type: e.shiftKey ? "redo" : "undo" });
      } else if ((e.key === "Delete" || e.key === "Backspace") && sel) {
        e.preventDefault();
        act({ type: "set", doc: removeLayer(doc, sel) });
        setSel(null);
      } else if (sel && e.key.startsWith("Arrow")) {
        const l = doc.layers.find((x) => x.id === sel);
        if (!l) return;
        e.preventDefault();
        const n = e.shiftKey ? 50 : 10;
        act({ type: "set", doc: patchLayer(doc, sel, { x: l.x + (e.key === "ArrowLeft" ? -n : e.key === "ArrowRight" ? n : 0), y: l.y + (e.key === "ArrowUp" ? -n : e.key === "ArrowDown" ? n : 0) }) });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [doc, sel]);

  /** Render, upload to the library, and save. Returns the image URL. */
  const save = async (): Promise<string | null> => {
    if (!stage.current) return null;
    setWorking(true);
    try {
      const up = await dispatch(uploadMedia({ brandId: design.brand_id, file: await exportJpeg(stage.current, doc, name), source: "studio" }));
      const url = uploadMedia.fulfilled.match(up) ? up.payload.url : null;
      const body = { brand_id: design.brand_id, name: name.trim() || t("studio.untitled"), format: doc.format, doc, preview_url: url, ...(design.id ? { revision: base.revision } : {}) };
      // The design itself is saved even when file storage isn't available.
      const r = await run<{ id: number; revision: number }>(design.id ? "put" : "post", design.id ? `/app/designs/${design.id}` : "/app/designs", body);
      if (!r) return null; // `run` already says why
      if (!url) setError((up.payload as string) ?? "errors.server");
      setSaved(true);
      setRestored(null);
      setBase({ revision: r.revision, name, doc });
      forgetUnsaved(keep);
      if (!design.id) navigate(`/app/studio/${r.id}`, { replace: true, state: { saved: true } });
      return url;
    } catch {
      setError("studio.exportFailed");
      return null;
    } finally {
      setWorking(false);
    }
  };
  const download = async () => {
    if (!stage.current) return;
    const file = await exportJpeg(stage.current, doc, name);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const off = busy || working;
  const Swatches = ({ value, onPick, label }: { value: string; onPick: (c: string) => void; label: string }) => (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={label}>
      {swatches.map((c) => <button key={c} type="button" className="gp-swatch" style={{ background: c }} aria-pressed={value.toLowerCase() === c.toLowerCase()} aria-label={c} onClick={() => onPick(c)} />)}
      <input type="color" className="gp-swatch p-0" value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#ffffff"} aria-label={t("studio.customColor")} onChange={(e) => onPick(e.target.value)} />
    </div>
  );
  return (
    <div className="portal-page">
      <PageHeader
        kicker={brand?.name}
        title={<input aria-label={t("studio.name")} className="w-full max-w-md rounded-lg bg-transparent" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />}
        actions={
          <>
            <Button variant="outline" size="icon" disabled={!past.length} onClick={() => act({ type: "undo" })} aria-label={t("studio.undo")}><Undo2 /></Button>
            <Button variant="outline" size="icon" disabled={!future.length} onClick={() => act({ type: "redo" })} aria-label={t("studio.redo")}><Redo2 /></Button>
            <Button variant="outline" size="icon" onClick={() => void download()} aria-label={t("studio.download")}><Download /></Button>
            <Button variant="outline" disabled={off} onClick={() => void save()}><Save /> {off ? t("common.saving") : t("common.save")}</Button>
            <Button className="gp-btn-primary" disabled={off} onClick={() => void save().then((url) => url && navigate(`/app/posts/new?brand=${design.brand_id}&media=${encodeURIComponent(url)}`))}><Send /> {t("studio.usePost")}</Button>
          </>
        }
      />
      {saved ? <Toast onClose={() => setSaved(false)}>{t("common.saved")}</Toast> : null}
      {restored ? <Restored onDiscard={() => { forgetUnsaved(keep); startOver(); }} /> : null}
      <ErrorNote error={error} />
      {error === "errors.designChanged" && loadLatest ? <Button variant="outline" className="mb-4" onClick={() => { forgetUnsaved(keep); loadLatest(); }}>{t("common.loadLatest")}</Button> : null}
      <div className="gp-studio">
        <Card title={t("studio.add")}>
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
            <Button variant="outline" onClick={() => add(textLayer({ text: t("studio.newText") }))}><Type /> {t("studio.text")}</Button>
            <Button variant="outline" onClick={() => setPicking(true)}><ImagePlus /> {t("studio.image")}</Button>
            <Button variant="outline" onClick={() => add(shapeLayer("rect", swatches[0]))}><Square /> {t("studio.rect")}</Button>
            <Button variant="outline" onClick={() => add(shapeLayer("ellipse", swatches[0]))}><Circle /> {t("studio.ellipse")}</Button>
          </div>
          <div className="mt-4 grid gap-3">
            <Field label={t("studio.format")}><select value={doc.format} onChange={(e) => set(resizeDoc(doc, e.target.value as DesignFormat))}>{(["square", "portrait", "story"] as const).map((f) => <option key={f} value={f}>{t(`format.${f}`)}</option>)}</select></Field>
            <div className="grid gap-1.5"><span className="gp-muted text-sm font-semibold">{t("studio.background")}</span><Swatches label={t("studio.background")} value={doc.background} onPick={(c) => set({ ...doc, background: c })} /></div>
            <label className="gp-switch"><input type="checkbox" checked={guides} onChange={(e) => setGuides(e.target.checked)} /><span>{t("studio.guides")}</span></label>
          </div>
        </Card>
        <div className="gp-studio-stage"><Canvas doc={doc} selected={sel} onSelect={setSel} onChange={(id, p) => set(patchLayer(doc, id, p))} guides={guides} stageRef={stage} /></div>
        <div className="grid gap-4">
          <Card title={layer ? t(`studio.layer.${layer.type}`) : t("studio.nothing")}>
            {layer ? (
              <div className="gp-form">
                {layer.type === "text" ? (
                  <>
                    <Field label={t("studio.text")}><textarea rows={3} value={layer.text} onChange={(e) => patch({ text: e.target.value })} /></Field>
                    <Field label={t("studio.font")}><select value={layer.fontFamily} onChange={(e) => patch({ fontFamily: e.target.value })}>{FONTS.map((f) => <option key={f}>{f}</option>)}</select></Field>
                    <Field label={t("studio.size", { n: layer.fontSize })}><input type="range" min={20} max={320} value={layer.fontSize} onChange={(e) => patch({ fontSize: Number(e.target.value) })} /></Field>
                    <div className="flex flex-wrap gap-2">
                      {(["left", "center", "right"] as const).map((a) => <button key={a} type="button" className="gp-pill" aria-pressed={layer.align === a} onClick={() => patch({ align: a })}>{t(`studio.align.${a}`)}</button>)}
                      <button type="button" className="gp-pill" aria-pressed={layer.bold} onClick={() => patch({ bold: !layer.bold })}>{t("studio.bold")}</button>
                    </div>
                  </>
                ) : (
                  <Field label={t("studio.opacity", { n: Math.round(layer.opacity * 100) })}><input type="range" min={10} max={100} value={Math.round(layer.opacity * 100)} onChange={(e) => patch({ opacity: Number(e.target.value) / 100 })} /></Field>
                )}
                {layer.type !== "image" ? <Swatches label={t("studio.color")} value={layer.fill} onPick={(c) => patch({ fill: c })} /> : null}
                <div className="grid grid-cols-2 gap-2">
                  {(["x", "y", "width", "height", "rotation"] as const).filter((k) => k in layer).map((k) => (
                    <Field key={k} label={t(`studio.pos.${k}`)}><input type="number" value={Math.round((layer as unknown as Record<string, number>)[k])} min={k === "width" || k === "height" ? 10 : undefined} onChange={(e) => { const n = Number(e.target.value); if (Number.isFinite(n) && (n >= 10 || !["width", "height"].includes(k))) patch({ [k]: n } as Partial<DesignLayer>); }} /></Field>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" size="icon" aria-label={t("studio.forward")} onClick={() => set(moveLayer(doc, layer.id, 1))}><ArrowUp /></Button>
                  <Button variant="outline" size="icon" aria-label={t("studio.backward")} onClick={() => set(moveLayer(doc, layer.id, -1))}><ArrowDown /></Button>
                  <Button variant="outline" size="icon" aria-label={t("editor.duplicate")} onClick={() => { const d = duplicateLayer(doc, layer.id); set(d.doc); setSel(d.id); }}><Copy /></Button>
                  <Button variant="outline" size="icon" aria-label={t("common.delete")} onClick={() => { set(removeLayer(doc, layer.id)); setSel(null); }}><Trash2 /></Button>
                </div>
              </div>
            ) : <p className="gp-muted text-sm">{t("studio.nothingBody")}</p>}
          </Card>
          {doc.layers.length ? (
            <Card title={t("studio.layers")}>
              <ul className="grid gap-1">
                {[...doc.layers].reverse().map((l) => <li key={l.id}><button type="button" className="gp-pill w-full justify-start truncate" aria-pressed={sel === l.id} onClick={() => setSel(l.id)}>{l.type === "text" ? l.text.slice(0, 28) || t("studio.text") : t(`studio.layer.${l.type}`)}</button></li>)}
              </ul>
            </Card>
          ) : null}
        </div>
      </div>
      <Modal open={picking} titleKey="editor.pick" onClose={() => setPicking(false)}>
        <MediaPicker brandId={design.brand_id} selected={[]} onToggle={(m) => { if (m.kind === "image") { placeImage(m.url); setPicking(false); } }} />
      </Modal>
    </div>
  );
}
