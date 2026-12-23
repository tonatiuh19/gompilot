import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Copy, Link2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { tenantCan, type ApprovalLinkRow, type PostRow } from "@shared/api";
import ServerGrid from "@/components/ServerGrid";
import { ErrorNote, Field, PageHeader, StatusBadge, Tabs, formatDate } from "@/components/kit";
import { MediaThumb, PostNetworks } from "@/components/social/bits";
import { SideDrawer } from "@/components/portal/SideDrawer";
import { Button } from "@/components/ui/button";
import { useBrands, useMembership, useSend } from "@/store/useResource";
import { PostLine } from "./Dashboard";

export function CopyBox({ value, label }: { value: string; label: string }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  return (
    <div className="grid gap-2">
      <input readOnly value={value} aria-label={label} className="w-full min-w-0 rounded-xl border border-input bg-muted px-3 py-2 font-mono text-xs" onFocus={(e) => e.target.select()} />
      <Button type="button" variant="outline" className="justify-self-start" onClick={() => void navigator.clipboard?.writeText(value).then(() => setCopied(true))}><Copy /> {copied ? t("common.copied") : t("common.copy")}</Button>
    </div>
  );
}

export default function Approvals() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const role = useMembership()?.role;
  const seesLinks = tenantCan(role, "posts.write");
  // Whoever has the link can approve, so only someone who can approve hands it out.
  const canLink = seesLinks && tenantCan(role, "posts.approve");
  const { brands } = useBrands();
  const [tab, setTab] = useState<"queue" | "links">("queue");
  const [open, setOpen] = useState(false);
  const [reload, setReload] = useState(0);
  const [form, setForm] = useState({ brand_id: 0, label: "", days: 7 });
  const [url, setUrl] = useState("");
  const { run, busy, error } = useSend();
  const create = async () => {
    const r = await run<{ url: string }>("post", "/app/approval-links", { ...form, brand_id: form.brand_id || brands[0]?.id });
    if (r) {
      setUrl(r.url);
      setReload((n) => n + 1);
    }
  };
  const linkState = (l: ApprovalLinkRow) => (l.revoked_at ? "revoked" : new Date(l.expires_at) < new Date() ? "expired" : "active");
  const revoke = async (id: number) => {
    if (await run("delete", `/app/approval-links/${id}`)) setReload((n) => n + 1);
  };
  return (
    <div className="portal-page">
      <PageHeader title={t("nav.approvals")} subtitle={t("approvals.sub")} actions={canLink ? <Button className="gp-btn-primary" onClick={() => { setUrl(""); setOpen(true); }}><Link2 /> {t("approvals.newLink")}</Button> : null} />
      {seesLinks ? <Tabs label={t("nav.approvals")} value={tab} onChange={setTab} options={[{ value: "queue", label: t("approvals.queue") }, { value: "links", label: t("approvals.links") }]} /> : null}
      <ErrorNote error={error} />
      {tab === "queue" ? (
        <ServerGrid<PostRow>
          grid="approvals"
          rowKey={(p) => p.id}
          onRowClick={(p) => navigate(`/app/posts/${p.id}`)}
          emptyMessage={t("approvals.empty")}
          columns={[
            { key: "caption", label: t("posts.col.post"), sticky: true, render: (p) => <span className="flex max-w-80 items-center gap-3"><MediaThumb media={p.media[0]} /><span className="truncate font-semibold">{p.caption || t("posts.noCaption")}</span></span> },
            { key: "brand", label: t("common.brand"), sortable: true, render: (p) => p.brand_name },
            { key: "networks", label: t("posts.col.networks"), render: (p) => <PostNetworks post={p} /> },
            { key: "scheduled_at", label: t("posts.col.when"), sortable: true, render: (p) => formatDate(p.scheduled_at, i18n.language, true, p.brand_timezone) },
            { key: "status", label: t("common.status"), render: (p) => <StatusBadge value={p.status} /> },
          ]}
          mobileCard={(p) => <PostLine post={p} />}
        />
      ) : (
        <ServerGrid<ApprovalLinkRow>
          grid="approvalLinks"
          reloadToken={reload}
          rowKey={(l) => l.id}
          emptyMessage={t("approvals.noLinks")}
          columns={[
            { key: "label", label: t("approvals.label"), sticky: true, render: (l) => <strong>{l.label || l.brand_name}</strong> },
            { key: "brand", label: t("common.brand"), sortable: true, render: (l) => l.brand_name },
            { key: "state", label: t("common.status"), render: (l) => <StatusBadge value={linkState(l)} /> },
            { key: "expires_at", label: t("approvals.expires"), sortable: true, render: (l) => formatDate(l.expires_at, i18n.language) },
            { key: "last_used_at", label: t("approvals.lastUsed"), render: (l) => formatDate(l.last_used_at, i18n.language, true) },
            { key: "actions", label: "", render: (l) => (linkState(l) === "active" ? <button type="button" className="gp-link-btn danger" onClick={() => void revoke(l.id)}>{t("approvals.revoke")}</button> : null) },
          ]}
        />
      )}
      <SideDrawer open={open} onClose={() => setOpen(false)} title={t("approvals.newLink")} subtitle={t("approvals.linkSub")} icon={<Link2 size={18} />}>
        {url ? (
          <div className="grid gap-3"><p>{t("approvals.ready")}</p><CopyBox value={url} label={t("approvals.newLink")} /></div>
        ) : (
          <div className="gp-form">
            <Field label={t("common.brand")}><select value={form.brand_id || brands[0]?.id || ""} onChange={(e) => setForm({ ...form, brand_id: Number(e.target.value) })}>{brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>
            <Field label={t("approvals.label")}><input value={form.label} maxLength={120} placeholder={t("approvals.labelPh")} onChange={(e) => setForm({ ...form, label: e.target.value })} /></Field>
            <Field label={t("approvals.validFor")}><select value={form.days} onChange={(e) => setForm({ ...form, days: Number(e.target.value) })}>{[3, 7, 14, 30].map((d) => <option key={d} value={d}>{t("common.days", { n: d })}</option>)}</select></Field>
            <ErrorNote error={error} />
            <Button className="gp-btn-primary" disabled={busy || !brands.length} onClick={() => void create()}>{t("approvals.create")}</Button>
          </div>
        )}
      </SideDrawer>
    </div>
  );
}
