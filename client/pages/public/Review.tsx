/** Approval link: a client reviews posts without an account. */
import { useState } from "react";
import { useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Check } from "lucide-react";
import type { PublicReview } from "@shared/api";
import { Brand, EmptyState, ErrorNote, Field, Spinner, formatDate } from "@/components/kit";
import { NetworkIcon, PostPreview } from "@/components/social/bits";
import { ReviewBox } from "@/components/social/ReviewBox";
import { useResource } from "@/store/useResource";

const NAME_KEY = "gp_reviewer";
const savedName = () => {
  try {
    return localStorage.getItem(NAME_KEY) ?? "";
  } catch {
    return "";
  }
};

export default function Review() {
  const { token } = useParams();
  const { t, i18n } = useTranslation();
  const { data, loading, error, reload } = useResource<PublicReview>(`/review/${token}`);
  const [name, setName] = useState(savedName);
  const [done, setDone] = useState<Record<number, "approved" | "changes_requested">>({});
  const waiting = (data?.posts ?? []).filter((p) => p.status === "pending_approval" && !done[p.id]);
  return (
    <main className="gp-wiz px-4 pb-16 pt-5">
      <div className="mx-auto max-w-3xl">
        <header className="mb-6 flex items-center justify-between gap-3">
          <Brand />
          <button type="button" className="gp-pill" onClick={() => void i18n.changeLanguage(i18n.language.startsWith("es") ? "en" : "es")}>{i18n.language.startsWith("es") ? "English" : "Español"}</button>
        </header>
        {loading && !data ? <Spinner label={t("common.loading")} /> : null}
        <ErrorNote error={error} onRetry={error === "errors.server" ? () => void reload() : undefined} />
        {data ? (
          <>
            <h1 className="font-display text-4xl">{data.brand_name}</h1>
            <p className="gp-muted mb-5 mt-1">{data.label ? `${data.label} · ` : ""}{t("review.waiting", { count: waiting.length })} · {t("review.until", { date: formatDate(data.expires_at, i18n.language) })}</p>
            {data.posts.length ? <div className="gp-card mb-5"><Field label={t("review.name")} hint={t("review.nameHint")}><input value={name} maxLength={120} autoComplete="name" onChange={(e) => { setName(e.target.value); try { localStorage.setItem(NAME_KEY, e.target.value); } catch { /* private mode */ } }} /></Field></div> : <EmptyState title={t("review.empty")} body={t("review.emptyBody")} />}
            <div className="grid gap-6">
              {data.posts.map((p) => {
                const d = done[p.id];
                return (
                  <article key={p.id} className="gp-card grid items-start gap-5 sm:grid-cols-[260px_minmax(0,1fr)]">
                    <PostPreview name={p.account_name || data.brand_name} caption={p.caption} media={p.media} type={p.post_type} />
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 font-bold">{p.networks.map((n) => <NetworkIcon key={n} network={n} />)} {t(`postType.${p.post_type}`)}</p>
                      <p className="gp-muted mb-3 text-sm">{p.scheduled_at ? formatDate(p.scheduled_at, i18n.language, true, data.timezone) : t("posts.noDate")}</p>
                      {d || p.status !== "pending_approval" ? (
                        <p className="gp-toast" role="status"><span className="inline-flex items-center gap-2"><Check size={16} aria-hidden /> {t(d === "changes_requested" ? "review.sentChanges" : "review.approved")}</span></p>
                      ) : (
                        <ReviewBox postId={p.id} revision={p.revision} onStale={() => void reload()} name={name} path={`/review/${token}/posts/${p.id}`} onDone={(x) => setDone((o) => ({ ...o, [p.id]: x }))} />
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        ) : null}
      </div>
    </main>
  );
}
