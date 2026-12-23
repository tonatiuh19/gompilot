/** Composer: new posts, edits, and the read-only record of what was published. */
import { useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowDown, ArrowUp, CalendarClock, Copy, ExternalLink, ImagePlus, RotateCcw, Rocket, Save, Trash2, X } from "lucide-react";
import { EDITABLE_STATUSES, POST_TYPES, tenantCan, type PostAction, type PostDetail, type PostMedia, type PostType, type SocialAccountRow } from "@shared/api";
import { Card, EmptyState, ErrorNote, Field, PageHeader, Spinner, StatusBadge, Toast, formatDate } from "@/components/kit";
import { AccountName, MediaThumb, NetworkIcon, PostPreview, TypeIcon } from "@/components/social/bits";
import AiCaption from "@/components/social/AiCaption";
import MediaPicker from "@/components/social/MediaPicker";
import { Modal } from "@/components/portal/Modal";
import { Button } from "@/components/ui/button";
import { Restored } from "@/components/portal/Restored";
import { fromZoned, toZoned } from "@/lib/time";
import { forgetUnsaved, readUnsaved, useKeepUnsaved, useUnsavedKey } from "@/lib/unsaved";
import { useBrands, useMembership, useResource, useSend } from "@/store/useResource";
import { ReviewBox } from "@/components/social/ReviewBox";

const CAPTION_MAX = 2200;

export default function PostEditor() {
  const { id } = useParams();
  const isNew = !id || id === "new";
  const { t } = useTranslation();
  const post = useResource<{ post: PostDetail }>(isNew ? null : `/app/posts/${id}`);
  const { all, loading, error } = useBrands();
  // Lives here because the form below starts over with every new version of the post.
  const [flash, setFlash] = useState<Flash | null>(null);
  const [round, setRound] = useState(0);
  if ((!isNew && !post.fresh) || (loading && !all.length))
    return <div className="portal-page">{post.error || error ? <ErrorNote error={post.error ?? error} onRetry={() => void post.reload()} /> : <Spinner label={t("common.loading")} />}</div>;
  if (!all.length) return <div className="portal-page"><EmptyState title={t("brands.none")} body={t("brands.noneBody")} action={<Button asChild><Link to="/app/brands">{t("nav.brands")}</Link></Button>} /></div>;
  const p = isNew ? null : post.fresh!.post;
  // Remount when the server copy changes, so the form never mixes two versions.
  return <Editor key={`${p ? `${p.id}-${p.revision}-${p.status}` : "new"}-${round}`} post={p} reload={post.reload} flash={flash} setFlash={setFlash} startOver={() => setRound((n) => n + 1)} />;
}

type Flash = { saved: string } | { error: string };
interface Draft { brandId: number; type: PostType; caption: string; link: string; media: PostMedia[]; accountIds: number[] | null; date: string; time: string }

function Editor({ post, reload, flash, setFlash, startOver }: { post: PostDetail | null; reload: () => unknown; flash: Flash | null; setFlash: (f: Flash | null) => void; startOver: () => void }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const role = useMembership()?.role;
  const { all, brands } = useBrands();
  const canWrite = tenantCan(role, "posts.write");
  const editable = canWrite && (!post || EDITABLE_STATUSES.includes(post.status));
  const firstBrand = post?.brand_id ?? (Number(params.get("brand")) || brands[0]?.id || 0);
  const firstTz = all.find((b) => b.id === firstBrand)?.timezone ?? post?.brand_timezone ?? "UTC";
  const [base] = useState<Draft>(() => ({
    brandId: firstBrand,
    type: post?.post_type ?? "post",
    caption: post?.caption ?? "",
    link: post?.link_url ?? "",
    media: post?.media ?? (params.get("media") ? [{ kind: params.get("kind") === "video" ? "video" : "image", url: params.get("media")! }] : []),
    accountIds: post ? post.targets.map((x) => x.account_id) : null,
    ...(post?.scheduled_at ? toZoned(post.scheduled_at, firstTz) : { date: params.get("date") ?? "", time: "10:00" }),
  }));
  const keep = useUnsavedKey(`post:${post?.id ?? `new?${params}`}`);
  const version = post?.revision ?? 0;
  const [restored] = useState(() => (editable ? readUnsaved<Draft>(keep, version) : null));
  const s = restored ?? base;
  const [brandId, setBrandId] = useState(s.brandId);
  const brand = all.find((b) => b.id === brandId);
  const tz = brand?.timezone ?? post?.brand_timezone ?? "UTC";
  const [type, setType] = useState<PostType>(s.type);
  const [caption, setCaption] = useState(s.caption);
  const [link, setLink] = useState(s.link);
  const [media, setMedia] = useState<PostMedia[]>(s.media);
  const [accountIds, setAccountIds] = useState<number[] | null>(s.accountIds);
  const [date, setDate] = useState(s.date);
  const [time, setTime] = useState(s.time);
  const form: Draft = { brandId, type, caption, link, media, accountIds, date, time };
  useKeepUnsaved(keep, version, form, editable && JSON.stringify(form) !== JSON.stringify(base));
  const [picking, setPicking] = useState(false);
  const [confirm, setConfirm] = useState<"publish" | "delete" | null>(null);
  const { run, busy, error, setError } = useSend();
  const accounts = useResource<{ items: SocialAccountRow[] }>(editable && brandId ? "/app/accounts" : null, { brand: brandId });
  const usable = useMemo(() => (accounts.data?.items ?? []).filter((a) => a.brand_id === brandId), [accounts.data, brandId]);
  // A new post starts with every healthy account of the brand selected.
  const chosen = accountIds ?? usable.filter((a) => a.status === "active").map((a) => a.id);
  const showLink = (n: string[]) => type === "post" && !media.length && n.includes("facebook");
  const networks = usable.filter((a) => chosen.includes(a.id)).map((a) => a.network);
  const needsApproval = Boolean(brand?.require_approval) && !tenantCan(role, "posts.approve");

  const save = async (action: PostAction) => {
    setConfirm(null);
    if (action === "schedule" && (!date || !time)) return setError("validation.post.when");
    const body = {
      brand_id: brandId, post_type: type, caption, link_url: (showLink(networks) && link.trim()) || null, media: media.map((m) => ({ url: m.url, kind: m.kind })), account_ids: accounts.data ? chosen.filter((a) => usable.some((x) => x.id === a)) : chosen, // one that was disconnected isn't on screen to uncheck
      scheduled_at: date && time ? fromZoned(date, time, tz) : null, action, ...(post ? { revision: post.revision } : {}),
    };
    const r = post ? await run<{ post: PostDetail }>("put", `/app/posts/${post.id}`, body) : await run<{ post: PostDetail }>("post", "/app/posts", body);
    if (!r) return;
    forgetUnsaved(keep);
    setFlash({ saved: r.post.status });
    if (post) void reload();
    else navigate(`/app/posts/${r.post.id}`, { replace: true });
  };
  const act = async (path: string) => {
    const r = await run<{ post: PostDetail }>("post", `/app/posts/${post!.id}/${path}`);
    if (r && path === "duplicate") navigate(`/app/posts/${r.post.id}`);
    else void reload();
  };
  const move = (i: number, d: number) => setMedia((m) => {
    const n = [...m];
    [n[i], n[i + d]] = [n[i + d], n[i]];
    return n;
  });
  const multi = type === "carousel";

  return (
    <div className="portal-page">
      <PageHeader
        kicker={brand?.name}
        title={post ? t("editor.edit") : t("editor.new")}
        subtitle={post ? <span className="inline-flex flex-wrap items-center gap-2"><StatusBadge value={post.status} /> {post.scheduled_at ? formatDate(post.scheduled_at, i18n.language, true, tz) : t("posts.noDate")}</span> : t("editor.sub")}
        actions={
          post && canWrite ? (
            <>
              {["failed", "partially_failed"].includes(post.status) ? <Button variant="outline" disabled={busy} onClick={() => void act("retry")}><RotateCcw /> {t("editor.retry")}</Button> : null}
              <Button variant="outline" disabled={busy} onClick={() => void act("duplicate")}><Copy /> {t("editor.duplicate")}</Button>
              {["publishing", "published", "partially_failed"].includes(post.status) ? null : <Button variant="outline" disabled={busy} onClick={() => setConfirm("delete")}><Trash2 /> {t("common.delete")}</Button>}
            </>
          ) : null
        }
      />
      {flash && "saved" in flash ? <Toast onClose={() => setFlash(null)}>{t(`editor.saved.${flash.saved}`, { defaultValue: t("common.saved") })}</Toast> : null}
      {restored ? <Restored onDiscard={() => { forgetUnsaved(keep); startOver(); }} /> : null}
      <ErrorNote error={error ?? (flash && "error" in flash ? flash.error : null)} />
      {error === "errors.postChanged" ? <Button variant="outline" className="mb-4" onClick={() => { forgetUnsaved(keep); void reload(); }}><RotateCcw /> {t("common.loadLatest")}</Button> : null}
      {post?.status === "pending_approval" && tenantCan(role, "posts.approve") ? <ReviewBox postId={post.id} revision={post.revision} onStale={() => { setFlash({ error: "errors.postChanged" }); void reload(); }} onDone={() => { setFlash(null); void reload(); }} /> : null}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="grid min-w-0 gap-4">
          {editable ? (
            <Card>
              <div className="gp-form">
                {!post && brands.length > 1 ? (
                  <Field label={t("common.brand")}>
                    <select value={brandId} onChange={(e) => { setBrandId(Number(e.target.value)); setAccountIds(null); setMedia([]); }}>
                      {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                    </select>
                  </Field>
                ) : null}
                <div className="grid gap-2">
                  <span className="gp-muted text-sm font-semibold">{t("editor.type")}</span>
                  <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("editor.type")}>
                    {POST_TYPES.map((x) => <button key={x} type="button" role="radio" aria-checked={type === x} className="gp-pill" onClick={() => setType(x)}><TypeIcon type={x} /> {t(`postType.${x}`)}</button>)}
                  </div>
                </div>
                <div className="grid gap-2">
                  <span className="gp-muted text-sm font-semibold">{t("editor.accounts")}</span>
                  <div className="flex flex-wrap gap-2">
                    {usable.map((a) => (
                      <button key={a.id} type="button" className="gp-pill max-w-full" aria-pressed={chosen.includes(a.id)} disabled={a.status !== "active" && !chosen.includes(a.id)} onClick={() => setAccountIds(chosen.includes(a.id) ? chosen.filter((x) => x !== a.id) : [...chosen, a.id])}>
                        <AccountName network={a.network} name={a.username ? `@${a.username}` : a.name} />
                        {a.status !== "active" ? <span className="text-destructive">{t("accounts.needsReconnect")}</span> : null}
                      </button>
                    ))}
                  </div>
                  {accounts.data && !usable.length ? <p className="gp-muted text-sm">{t("editor.noAccounts")} {tenantCan(role, "accounts.connect") ? <Link className="gp-link-btn" to="/app/accounts">{t("editor.connect")}</Link> : null}</p> : null}
                </div>
                <div className="grid gap-2">
                  <span className="gp-muted text-sm font-semibold">{t("editor.media")}</span>
                  <ul className="grid gap-2">
                    {media.map((m, i) => (
                      <li key={m.url} className="flex items-center gap-2 rounded-xl border border-border p-2">
                        <MediaThumb media={m} />
                        <span className="flex-1 text-sm">{t("editor.fileN", { n: i + 1 })}</span>
                        <button type="button" className="pf-icon-btn" disabled={i === 0} onClick={() => move(i, -1)} aria-label={t("editor.moveUp", { n: i + 1 })}><ArrowUp size={16} /></button>
                        <button type="button" className="pf-icon-btn" disabled={i === media.length - 1} onClick={() => move(i, 1)} aria-label={t("editor.moveDown", { n: i + 1 })}><ArrowDown size={16} /></button>
                        <button type="button" className="pf-icon-btn" onClick={() => setMedia(media.filter((_, n) => n !== i))} aria-label={t("editor.removeFile", { n: i + 1 })}><X size={16} /></button>
                      </li>
                    ))}
                  </ul>
                  <Button type="button" variant="outline" className="justify-self-start" onClick={() => setPicking(true)}><ImagePlus /> {t("editor.addMedia")}</Button>
                  <p className="gp-muted text-xs">{t(`editor.hint.${type}`)}</p>
                </div>
                {type !== "story" ? (
                  <Field label={t("editor.caption")}>
                    <textarea rows={6} value={caption} onChange={(e) => setCaption(e.target.value)} placeholder={t("editor.captionPh")} />
                  </Field>
                ) : null}
                {type !== "story" ? <span className={caption.length > CAPTION_MAX ? "text-xs font-bold text-destructive" : "gp-muted text-xs"}>{t("editor.count", { n: caption.length, max: CAPTION_MAX, tags: (caption.match(/#[\p{L}\p{N}_]+/gu) ?? []).length })}</span> : null}
                {type !== "story" ? <AiCaption key={brandId} brandId={brandId} text={caption} onUse={(o, mode) => setCaption(mode === "hashtags" ? `${caption.trim()}\n\n${o}`.trim() : o)} /> : null}
                {showLink(networks) ? (
                  <Field label={t("editor.link")} hint={t("editor.linkHint")}><input type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" /></Field>
                ) : null}
                <div className="gp-form-grid grid gap-3">
                  <Field label={t("editor.date")}><input type="date" value={date} min={toZoned(new Date(), tz).date} onChange={(e) => setDate(e.target.value)} /></Field>
                  <Field label={t("editor.time")}><input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></Field>
                </div>
                <p className="gp-muted text-xs">{t("editor.tz", { tz })}{needsApproval ? ` ${t("editor.needsApproval")}` : ""}</p>
                <div className="flex flex-wrap gap-2">
                  <Button className="gp-btn-primary" disabled={busy} onClick={() => void save("schedule")}><CalendarClock /> {busy ? t("common.saving") : t(needsApproval ? "editor.submit" : "editor.schedule")}</Button>
                  <Button variant="outline" disabled={busy} onClick={() => void save("draft")}><Save /> {t("editor.draft")}</Button>
                  {!needsApproval ? <Button variant="outline" disabled={busy} onClick={() => setConfirm("publish")}><Rocket /> {t("editor.now")}</Button> : null}
                </div>
              </div>
            </Card>
          ) : (
            <Card title={t("editor.content")}><p className="whitespace-pre-wrap break-words">{caption || t("posts.noCaption")}</p></Card>
          )}
          {post && post.targets.length ? (
            <Card title={t("editor.delivery")}>
              <ul className="gp-list">
                {post.targets.map((x) => (
                  <li key={x.id}>
                    <div className="min-w-0">
                      <strong><AccountName network={x.network} name={x.account_name} /></strong>
                      <span className="break-words">{x.last_error ?? (x.published_at ? formatDate(x.published_at, i18n.language, true, tz) : t("editor.waiting"))}</span>
                      {x.permalink ? <a className="gp-link-btn" href={x.permalink} target="_blank" rel="noreferrer">{t("editor.open")} <ExternalLink size={13} /></a> : null}
                    </div>
                    <StatusBadge value={x.status} />
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
          {post?.reviews.length ? (
            <Card title={t("editor.reviews")}>
              <ul className="gp-list">
                {post.reviews.map((r) => <li key={r.id}><div><strong>{r.reviewer}</strong><span>{r.comment ? `“${r.comment}” · ` : ""}{formatDate(r.created_at, i18n.language, true)}</span></div><StatusBadge value={r.decision} /></li>)}
              </ul>
            </Card>
          ) : null}
        </div>
        <aside className="grid gap-3 lg:sticky lg:top-4">
          <PostPreview name={brand?.name ?? post?.brand_name ?? ""} logo={brand?.kit.logo_url} color={brand?.kit.colors[0]} caption={caption} media={media} type={type} />
          <p className="flex justify-center gap-2">{[...new Set(networks)].map((n) => <NetworkIcon key={n} network={n} size={20} />)}</p>
        </aside>
      </div>
      <Modal open={picking} titleKey="editor.pick" onClose={() => setPicking(false)}>
        <div className="grid gap-3">
          <MediaPicker brandId={brandId} selected={media.map((m) => m.url)} onToggle={(m) => setMedia((cur) => (cur.some((x) => x.url === m.url) ? cur.filter((x) => x.url !== m.url) : multi ? [...cur, { kind: m.kind, url: m.url, mime_type: m.mime_type }].slice(0, 10) : [{ kind: m.kind, url: m.url, mime_type: m.mime_type }]))} />
          <Button type="button" onClick={() => setPicking(false)}>{t("editor.usePicked", { n: media.length })}</Button>
        </div>
      </Modal>
      <Modal open={confirm !== null} titleKey={confirm === "delete" ? "editor.deleteTitle" : "editor.nowTitle"} onClose={() => setConfirm(null)}>
        <p>{t(confirm === "delete" ? "editor.deleteBody" : "editor.nowBody", { count: chosen.length })}</p>
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={() => setConfirm(null)}>{t("common.cancel")}</Button>
          {confirm === "delete" ? (
            <Button variant="destructive" disabled={busy} onClick={async () => { if (await run("delete", `/app/posts/${post!.id}`)) navigate("/app/posts"); else setConfirm(null); }}>{t("common.delete")}</Button>
          ) : (
            <Button className="gp-btn-primary" disabled={busy} onClick={() => void save("publish_now")}>{t("editor.now")}</Button>
          )}
        </div>
      </Modal>
    </div>
  );
}
