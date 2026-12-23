import { useState } from "react";
import { useTranslation } from "react-i18next";
import { KeyRound } from "lucide-react";
import type { ApiTokenRow } from "@shared/api";
import { Card, EmptyState, ErrorNote, Field, PageHeader, formatDate } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { useResource, useSend } from "@/store/useResource";
import { CopyBox } from "./Approvals";

export default function Tokens() {
  const { t, i18n } = useTranslation();
  const { data, error, reload } = useResource<{ items: ApiTokenRow[] }>("/app/tokens");
  const [name, setName] = useState("");
  const [token, setToken] = useState("");
  const { run, busy, error: sendErr } = useSend();
  return (
    <div className="portal-page">
      <PageHeader title={t("nav.tokens")} subtitle={t("tokens.sub")} />
      <ErrorNote error={error ?? sendErr} />
      <div className="gp-two-col">
        <Card title={t("tokens.new")}>
          {token ? (
            <div className="grid gap-3"><p className="text-sm">{t("tokens.once")}</p><CopyBox value={token} label={t("tokens.new")} /><button type="button" className="gp-link-btn" onClick={() => setToken("")}>{t("common.done")}</button></div>
          ) : (
            <form className="gp-form" onSubmit={async (e) => { e.preventDefault(); const r = await run<{ token: string }>("post", "/app/tokens", { name: name.trim() }); if (r) { setToken(r.token); setName(""); void reload(); } }}>
              <Field label={t("tokens.name")}><input value={name} maxLength={80} placeholder="Claude" onChange={(e) => setName(e.target.value)} /></Field>
              <Button type="submit" disabled={busy || !name.trim()} className="justify-self-start"><KeyRound /> {t("tokens.create")}</Button>
            </form>
          )}
          <p className="gp-muted mt-4 break-all text-xs">{t("tokens.endpoint")}: <code>{`${window.location.origin}/api/mcp`}</code></p>
        </Card>
        <Card title={t("tokens.active")}>
          {data?.items.length ? (
            <ul className="gp-list">{data.items.map((k) => <li key={k.id}><div><strong>{k.name}</strong><span>{k.prefix}… · {k.last_used_at ? t("tokens.used", { date: formatDate(k.last_used_at, i18n.language, true) }) : t("tokens.never")}</span></div><button type="button" className="gp-link-btn danger" disabled={busy} onClick={() => void run("delete", `/app/tokens/${k.id}`).then(() => reload())}>{t("approvals.revoke")}</button></li>)}</ul>
          ) : <EmptyState icon={<KeyRound size={26} />} title={t("tokens.empty")} />}
        </Card>
      </div>
    </div>
  );
}
