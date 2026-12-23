import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Check, MessageSquareWarning } from "lucide-react";
import { ErrorNote } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { useSend } from "@/store/useResource";

/** Approve or ask for changes on the version being shown. `path`/`name` let the public review link reuse it. */
export function ReviewBox({ postId, revision, onDone, onStale, path, name }: { postId: number; revision: number; /** The post was edited meanwhile: show the new version. */ onStale: () => void; onDone: (decision: "approved" | "changes_requested") => void; path?: string; name?: string }) {
  const { t } = useTranslation();
  const [asking, setAsking] = useState(false);
  const [comment, setComment] = useState("");
  const { run, busy, error, setError } = useSend();
  const decide = async (decision: "approved" | "changes_requested") => {
    if (decision === "changes_requested" && !comment.trim()) return setError("validation.commentRequired");
    if (name !== undefined && name.trim().length < 2) return setError("validation.reviewerName");
    if (await run("post", path ?? `/app/posts/${postId}/review`, { decision, revision, comment: comment.trim() || undefined, ...(name !== undefined ? { name: name.trim() } : {}) })) onDone(decision);
  };
  useEffect(() => {
    if (error === "errors.postChanged") onStale();
  }, [error]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="mb-4 grid gap-3 rounded-2xl border border-border bg-card p-4">
      <strong>{t("review.question")}</strong>
      <ErrorNote error={error} />
      {asking ? <div className="gp-field"><textarea rows={3} autoFocus value={comment} maxLength={1000} onChange={(e) => setComment(e.target.value)} aria-label={t("review.comment")} placeholder={t("review.commentPh")} /></div> : null}
      <div className="flex flex-wrap gap-2">
        {asking ? (
          <>
            <Button disabled={busy} onClick={() => void decide("changes_requested")}><MessageSquareWarning /> {t("review.send")}</Button>
            <Button variant="outline" onClick={() => setAsking(false)}>{t("common.cancel")}</Button>
          </>
        ) : (
          <>
            <Button className="gp-btn-primary" disabled={busy} onClick={() => void decide("approved")}><Check /> {t("review.approve")}</Button>
            <Button variant="outline" disabled={busy} onClick={() => setAsking(true)}><MessageSquareWarning /> {t("review.changes")}</Button>
          </>
        )}
      </div>
    </div>
  );
}
