import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { NotificationRow } from "@shared/api";
import { EmptyState, ErrorNote, PageHeader, Spinner, formatDate } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { useResource, useSend } from "@/store/useResource";

export default function Notifications() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { data, loading, error, reload } = useResource<{ unread: number; items: NotificationRow[] }>("/app/notifications");
  const { run, busy } = useSend();
  return (
    <div className="portal-page">
      <PageHeader title={t("notifications.title")} actions={data?.unread ? <Button variant="outline" disabled={busy} onClick={() => void run("post", "/app/notifications/read").then(() => reload())}>{t("notifications.readAll")}</Button> : null} />
      <ErrorNote error={error} onRetry={() => void reload()} />
      {loading && !data ? <Spinner label={t("common.loading")} /> : null}
      {data && !data.items.length ? <EmptyState title={t("notifications.empty")} body={t("notifications.emptyBody")} /> : null}
      <ul className="grid gap-2">
        {data?.items.map((x) => (
          <li key={x.id}>
            {/* Links come from our own API, and only in-app paths are followed. */}
            <button type="button" className="gp-choice w-full" onClick={() => x.link?.startsWith("/app/") && navigate(x.link)}>
              <span className="flex items-start gap-2">{x.read_at ? null : <span className="mt-1.5 size-2 shrink-0 rounded-full bg-magenta" aria-label={t("notifications.unread")} />}<span>{t(`notifications.kind.${x.kind}`, { ...x.data, defaultValue: x.kind })}</span></span>
              <span className="gp-muted text-xs">{formatDate(x.created_at, i18n.language, true)}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
