import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Link2, RefreshCw, Unplug } from "lucide-react";
import { tenantCan, type MetaCandidate, type SocialAccountRow, type SocialStatus } from "@shared/api";
import { Card, EmptyState, ErrorNote, PageHeader, Spinner, StatusBadge, Toast, formatDate } from "@/components/kit";
import { Avatar, NetworkIcon } from "@/components/social/bits";
import { Modal } from "@/components/portal/Modal";
import { Button } from "@/components/ui/button";
import { translateApiError } from "@/lib/api";
import { useBrands, useMembership, useResource, useSend } from "@/store/useResource";

/** Full-page trip to Facebook. A seam so tests can assert it without navigating. */
export const nav = { go: (url: string) => window.location.assign(url) };

export default function Accounts() {
  const { t, i18n } = useTranslation();
  const [params, setParams] = useSearchParams();
  const canConnect = tenantCan(useMembership()?.role, "accounts.connect");
  const { brands, loading: bl } = useBrands();
  const { data, loading, error, reload } = useResource<{ items: SocialAccountRow[] }>("/app/accounts");
  const status = useResource<{ status: SocialStatus }>("/app/status");
  const connection = params.get("connection");
  const cands = useResource<{ brand_id: number; items: MetaCandidate[] }>(connection && canConnect ? `/app/meta/connections/${connection}` : null);
  const [off, setOff] = useState<string[]>([]);
  const [done, setDone] = useState<number | null>(null);
  const [drafted, setDrafted] = useState(0);
  const [leaving, setLeaving] = useState<SocialAccountRow | null>(null);
  const { run, busy, error: sendErr } = useSend();
  const ready = status.data ? status.data.status.meta && status.data.status.encryption : true;
  const picked = (cands.data?.items ?? []).filter((c) => !off.includes(c.key)).map((c) => c.key);
  const goConnect = async (brandId: number) => {
    const r = await run<{ url: string }>("get", `/app/brands/${brandId}/meta/connect-url`);
    if (r) nav.go(r.url);
  };
  const finish = async () => {
    const r = await run<{ connected: number }>("post", `/app/meta/connections/${connection}`, { keys: picked });
    if (!r) return;
    setDone(r.connected);
    setParams({});
    void reload();
  };
  return (
    <div className="portal-page">
      <PageHeader title={t("nav.accounts")} subtitle={t("accounts.sub")} />
      {done !== null ? <Toast onClose={() => setDone(null)}>{t("accounts.connected", { count: done })}</Toast> : null}
      {drafted ? <Toast onClose={() => setDrafted(0)}>{t("accounts.drafted", { count: drafted })}</Toast> : null}
      {params.get("connect_error") ? <p className="gp-error mb-4" role="alert"><span>{translateApiError(t, params.get("connect_error"))}</span><button type="button" className="gp-link-btn" onClick={() => setParams({})}>{t("common.dismiss")}</button></p> : null}
      {canConnect && !ready ? <p className="gp-note mb-4">{t("accounts.notReady")}</p> : null}
      <ErrorNote error={error ?? (connection ? null : sendErr)} />
      {(loading && !data) || (bl && !brands.length) ? <Spinner label={t("common.loading")} /> : null}
      {!bl && !brands.length ? <EmptyState title={t("brands.none")} body={t("brands.noneBody")} /> : null}
      <div className="grid gap-4">
        {brands.map((b) => {
          const mine = (data?.items ?? []).filter((a) => a.brand_id === b.id);
          return (
            <Card key={b.id} title={b.name} actions={canConnect ? <Button variant="outline" disabled={busy || !ready} onClick={() => void goConnect(b.id)}><Link2 /> {t("accounts.connect")}</Button> : null}>
              {mine.length ? (
                <ul className="gp-list">
                  {mine.map((a) => (
                    <li key={a.id} className="flex-wrap">
                      <span className="flex min-w-0 flex-1 basis-56 items-center gap-3">
                        <Avatar src={a.picture_url} />
                        <span className="min-w-0"><strong className="flex items-center gap-1.5"><NetworkIcon network={a.network} /> <span className="truncate">{a.username ? `@${a.username}` : a.name}</span></strong><span className="gp-muted block break-words text-xs">{a.last_error ?? t("accounts.checked", { date: formatDate(a.last_checked_at, i18n.language, true) })}</span></span>
                      </span>
                      <span className="flex flex-wrap items-center gap-2">
                        <StatusBadge value={a.status} />
                        {canConnect ? (
                          <>
                            <button type="button" className="pf-icon-btn" disabled={busy} aria-label={t("accounts.check", { name: a.name })} onClick={() => void run("post", `/app/accounts/${a.id}/check`).then(() => reload())}><RefreshCw size={16} /></button>
                            <button type="button" className="pf-icon-btn" disabled={busy} aria-label={t("accounts.disconnectN", { name: a.name })} onClick={() => setLeaving(a)}><Unplug size={16} /></button>
                          </>
                        ) : null}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : <p className="gp-muted text-sm">{t(canConnect ? "accounts.noneConnect" : "accounts.none")}</p>}
            </Card>
          );
        })}
      </div>
      <Modal open={Boolean(connection) && canConnect} titleKey="accounts.pickTitle" onClose={() => setParams({})}>
        <p className="gp-muted mb-3 text-sm">{t("accounts.pickBody", { brand: brands.find((b) => b.id === cands.data?.brand_id)?.name ?? "" })}</p>
        {cands.loading && !cands.data ? <Spinner label={t("common.loading")} /> : null}
        <ErrorNote error={cands.error ?? sendErr} />
        <ul className="grid gap-2">
          {cands.data?.items.map((c) => (
            <li key={c.key}>
              <label className="flex min-h-14 items-center gap-3 rounded-xl border border-border p-2">
                <input type="checkbox" className="size-5 accent-[hsl(var(--brand))]" checked={!off.includes(c.key)} onChange={() => setOff((o) => (o.includes(c.key) ? o.filter((k) => k !== c.key) : [...o, c.key]))} />
                <Avatar src={c.picture_url} />
                <span className="min-w-0 flex-1 truncate">{c.username ? `@${c.username}` : c.name}</span>
                <NetworkIcon network={c.network} />
              </label>
            </li>
          ))}
        </ul>
        <Button className="gp-btn-primary mt-4 w-full" disabled={busy || !picked.length} onClick={() => void finish()}>{t("accounts.connectN", { n: picked.length })}</Button>
      </Modal>
      <Modal open={Boolean(leaving)} titleKey="accounts.disconnect" onClose={() => setLeaving(null)}>
        <p>{t("accounts.disconnectBody", { name: leaving?.name ?? "" })}</p>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setLeaving(null)}>{t("common.cancel")}</Button>
          <Button variant="destructive" disabled={busy} onClick={async () => { const r = await run<{ posts_to_draft?: number }>("delete", `/app/accounts/${leaving!.id}`); setDrafted(r?.posts_to_draft ?? 0); setLeaving(null); void reload(); }}>{t("accounts.disconnect")}</Button>
        </div>
      </Modal>
    </div>
  );
}
