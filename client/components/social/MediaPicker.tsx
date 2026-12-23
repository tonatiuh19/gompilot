/** Brand library: upload, search and pick files. Used on the Media page and inside the composer. */
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Check, Trash2, Upload } from "lucide-react";
import type { MediaRow } from "@shared/api";
import { EmptyState, ErrorNote, FilterSelect, SearchBox, Spinner } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { grids } from "@/store/slices/grids";
import { uploadMedia } from "@/store/slices/resourceSlice";
import { useSend } from "@/store/useResource";

export const ACCEPT = "image/jpeg,image/png,image/webp,video/mp4,video/quicktime";

export default function MediaPicker({ brandId, selected, onToggle, canWrite = true, grid = "mediaPicker" }: { brandId: number; selected?: string[]; onToggle?: (m: MediaRow) => void; canWrite?: boolean; grid?: "media" | "mediaPicker" }) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const g = grids[grid];
  const { items, query, pagination, loading, error } = useAppSelector((s) => s[grid]);
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(0);
  const [upErr, setUpErr] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<number | null>(null);
  const { run, error: delErr } = useSend();

  // The brand travels as a filter, and picking another one starts from its first page.
  useEffect(() => {
    dispatch(g.actions.setFilter({ key: "brand", value: String(brandId) }));
  }, [brandId, dispatch, g]);
  const ready = query.filters?.brand === String(brandId);
  const reload = () => dispatch(g.fetch({ query }));
  useEffect(() => {
    if (ready) void dispatch(g.fetch({ query }));
  }, [dispatch, g, query, ready]);

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setUpErr(null);
    setUploading(files.length);
    for (const file of Array.from(files)) {
      const r = await dispatch(uploadMedia({ brandId, file }));
      setUploading((n) => n - 1);
      if (uploadMedia.fulfilled.match(r)) onToggle?.(r.payload);
      else setUpErr(r.payload ?? "errors.server");
    }
    setUploading(0);
    if (input.current) input.current.value = "";
    void reload();
  };

  return (
    <div className="grid gap-3">
      <div className="gp-grid-toolbar">
        <SearchBox value={query.q ?? ""} onSearch={(q) => dispatch(g.actions.setSearch(q))} placeholder={t("media.search")} />
        <FilterSelect label={t("media.kind")} value={query.filters?.kind ?? "all"} options={["image", "video"].map((v) => ({ value: v, label: t(`media.${v}`) }))} onChange={(value) => dispatch(g.actions.setFilter({ key: "kind", value }))} />
        {canWrite ? (
          <div className="gp-grid-extra">
            <input ref={input} type="file" accept={ACCEPT} multiple hidden data-testid="media-input" onChange={(e) => void onFiles(e.target.files)} />
            <Button type="button" variant="outline" disabled={uploading > 0} onClick={() => input.current?.click()}>
              <Upload /> {uploading ? t("media.uploading", { n: uploading }) : t("media.upload")}
            </Button>
          </div>
        ) : null}
      </div>
      <ErrorNote error={upErr ?? delErr ?? error} />
      {loading && !items.length ? <Spinner label={t("common.loading")} /> : null}
      {!loading && !items.length ? <EmptyState title={t("media.empty")} body={t("media.emptyBody")} /> : null}
      <div className="gp-media-grid">
        {items.map((m) => {
          const on = selected?.includes(m.url);
          const inner = m.kind === "video" ? <video src={m.url} muted preload="metadata" /> : <img src={m.url} alt={m.filename || t("media.image")} loading="lazy" />;
          return onToggle ? (
            <button key={m.id} type="button" className="gp-media-tile" aria-pressed={on} aria-label={m.filename || t("media.image")} onClick={() => onToggle(m)}>
              {inner}
              {on ? <span className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-brand text-white"><Check size={14} /></span> : null}
            </button>
          ) : (
            <div key={m.id} className="gp-media-tile">
              {inner}
              {canWrite ? (
                <button
                  type="button"
                  className="absolute bottom-1.5 right-1.5 inline-flex min-h-9 items-center gap-1 rounded-full bg-card px-3 text-xs font-bold text-destructive"
                  aria-label={confirming === m.id ? t("common.confirmDelete") : t("media.delete", { name: m.filename })}
                  onBlur={() => setConfirming(null)}
                  onClick={async () => {
                    if (confirming !== m.id) return setConfirming(m.id);
                    setConfirming(null);
                    if (await run("delete", `/app/media/${m.id}`)) void reload();
                  }}
                >
                  <Trash2 size={14} /> {confirming === m.id ? t("common.confirmDelete") : null}
                </button>
              ) : null}
            </div>
          );
        })}
      </div>
      {pagination && pagination.totalPages > 1 ? (
        <div className="flex items-center justify-center gap-3 text-sm">
          <Button type="button" variant="outline" size="sm" disabled={query.page <= 1} onClick={() => dispatch(g.actions.setPage(query.page - 1))}>{t("common.prev")}</Button>
          <span>{t("common.pageOf", { page: pagination.page, total: pagination.totalPages })}</span>
          <Button type="button" variant="outline" size="sm" disabled={query.page >= pagination.totalPages} onClick={() => dispatch(g.actions.setPage(query.page + 1))}>{t("common.next")}</Button>
        </div>
      ) : null}
    </div>
  );
}
