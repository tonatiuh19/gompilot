import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Archive, ExternalLink, MessageSquare, Reply, RotateCcw, Sparkles } from "lucide-react";
import { tenantCan, type InboxRow, type SocialStatus } from "@shared/api";
import ServerGrid from "@/components/ServerGrid";
import { ErrorNote, PageHeader, StatusBadge, formatDate } from "@/components/kit";
import { AccountName } from "@/components/social/bits";
import { SideDrawer } from "@/components/portal/SideDrawer";
import { Button } from "@/components/ui/button";
import { useMembership, useResource, useSend } from "@/store/useResource";

export default function Inbox() {
  const { t, i18n } = useTranslation();
  const role = useMembership()?.role;
  const canReply = tenantCan(role, "inbox.reply");
  const status = useResource<{ status: SocialStatus; insights: boolean }>("/app/status");
  const [c, setC] = useState<InboxRow | null>(null);
  const [text, setText] = useState("");
  const [options, setOptions] = useState<string[]>([]);
  const [n, setN] = useState(0);
  const { run, busy, error, setError } = useSend();
  const open = (r: InboxRow) => {
    setC(r);
    setText("");
    setOptions([]);
    setError(null);
  };
  const finish = async (p: Promise<unknown>) => {
    if (await p) {
      setC(null);
      setN((x) => x + 1);
    }
  };
  const suggest = async () => {
    const r = await run<{ options: string[] }>("post", `/app/inbox/${c!.id}/suggest`);
    if (r) setOptions(r.options);
  };
  return (
    <div className="portal-page">
      <PageHeader title={t("nav.inbox")} subtitle={t("inbox.sub")} />
      {status.data && !status.data.insights ? <p className="gp-note mb-4">{t("inbox.off")}</p> : null}
      <ServerGrid<InboxRow>
        grid="inbox"
        reloadToken={n}
        rowKey={(r) => r.id}
        onRowClick={open}
        searchPlaceholder={t("inbox.search")}
        emptyMessage={t("inbox.empty")}
        filters={[
          { key: "status", label: t("common.status"), options: ["open", "replied", "archived"].map((v) => ({ value: v, label: t(`status.${v}`) })) },
          { key: "network", label: t("inbox.network"), options: [{ value: "facebook", label: "Facebook" }, { value: "instagram", label: "Instagram" }] },
        ]}
        columns={[
          { key: "author", label: t("inbox.author"), sticky: true, render: (r) => <strong>{r.author_name}</strong> },
          { key: "message", label: t("inbox.message"), wrap: true, render: (r) => <span className="line-clamp-2 max-w-md break-words">{r.message}</span> },
          { key: "account", label: t("inbox.account"), render: (r) => <AccountName network={r.network} name={r.account_name} /> },
          { key: "status", label: t("common.status"), render: (r) => <StatusBadge value={r.status} /> },
          { key: "commented_at", label: t("common.date"), sortable: true, render: (r) => formatDate(r.commented_at, i18n.language, true) },
        ]}
        mobileCard={(r) => <button type="button" className="gp-mobile-card" onClick={() => open(r)}><div className="gp-mobile-card-top"><strong>{r.author_name}</strong><StatusBadge value={r.status} /></div><span className="line-clamp-2 break-words">{r.message}</span></button>}
      />
      <SideDrawer open={Boolean(c)} busy={busy} onClose={() => setC(null)} title={c?.author_name ?? ""} subtitle={c ? `${c.brand_name} · ${formatDate(c.commented_at, i18n.language, true)}` : ""} icon={<MessageSquare size={18} />}>
        {c ? (
          <div className="grid gap-4">
            <blockquote className="whitespace-pre-wrap break-words rounded-2xl bg-muted p-4">{c.message}</blockquote>
            {c.permalink ? <a className="gp-link-btn" href={c.permalink} target="_blank" rel="noreferrer">{t("editor.open")} <ExternalLink size={13} /></a> : null}
            {c.reply_text ? <div><strong className="text-sm">{t("inbox.replied")}</strong><p className="mt-1 whitespace-pre-wrap break-words rounded-2xl bg-accent p-4">{c.reply_text}</p></div> : null}
            <ErrorNote error={error} />
            {canReply && c.status !== "replied" ? (
              <>
                {options.map((o, i) => <button key={i} type="button" className="gp-choice text-sm" onClick={() => setText(o)}>{o}</button>)}
                <div className="gp-field"><textarea rows={4} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} aria-label={t("inbox.reply")} placeholder={t("inbox.replyPh")} /></div>
                <div className="flex flex-wrap gap-2">
                  <Button className="gp-btn-primary" disabled={busy || !text.trim()} onClick={() => void finish(run("post", `/app/inbox/${c.id}/reply`, { message: text.trim() }))}><Reply /> {t("inbox.send")}</Button>
                  <Button variant="outline" disabled={busy} onClick={() => void suggest()}><Sparkles /> {t("inbox.suggest")}</Button>
                  <Button variant="outline" disabled={busy} onClick={() => void finish(run("patch", `/app/inbox/${c.id}`, { status: c.status === "archived" ? "open" : "archived" }))}>{c.status === "archived" ? <RotateCcw /> : <Archive />} {t(c.status === "archived" ? "inbox.reopen" : "inbox.archive")}</Button>
                </div>
              </>
            ) : null}
          </div>
        ) : null}
      </SideDrawer>
    </div>
  );
}
