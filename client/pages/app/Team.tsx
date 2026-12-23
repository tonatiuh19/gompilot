import { useState } from "react";
import { useTranslation } from "react-i18next";
import { UserPlus, Users } from "lucide-react";
import { EMAIL_RE, normalizeEmail, type InviteRow, type MemberRow, type TenantRole } from "@shared/api";
import ServerGrid from "@/components/ServerGrid";
import { Card, ErrorNote, Field, PageHeader, StatusBadge, Toast, formatDate } from "@/components/kit";
import { SideDrawer } from "@/components/portal/SideDrawer";
import { Button } from "@/components/ui/button";
import { useAppSelector } from "@/store/hooks";
import { useBrands, useMembership, useResource, useSend } from "@/store/useResource";

const INVITE_ROLES: TenantRole[] = ["admin", "editor", "viewer", "client"];
type Form = { id: number | null; email: string; role: TenantRole; all: boolean; brand_ids: number[]; name?: string };

export default function Team() {
  const { t, i18n } = useTranslation();
  const me = useAppSelector((s) => s.auth.user);
  const mine = useMembership();
  const myRole = mine?.role;
  // Someone limited to certain brands can only share those.
  const reach = mine?.all_brands ?? true;
  const { brands } = useBrands();
  const invites = useResource<{ items: InviteRow[] }>("/app/invites");
  const [f, setF] = useState<Form | null>(null);
  const [n, setN] = useState(0);
  const [sent, setSent] = useState<string | null>(null);
  const [unsent, setUnsent] = useState<string | null>(null);
  const { run, busy, error, setError } = useSend();
  const open = (m?: MemberRow) => {
    if (m && (m.user_id === me?.id || (m.role === "owner" && myRole !== "owner"))) return;
    setError(null);
    setF(m ? { id: m.id, email: m.email, role: m.role, all: m.all_brands, brand_ids: m.brand_ids, name: m.full_name || m.email } : { id: null, email: "", role: "editor", all: reach, brand_ids: [] });
  };
  const limited = Boolean(f && (f.role === "client" || !f.all) && f.role !== "owner");
  const submit = async () => {
    if (!f) return;
    if (!f.id && !EMAIL_RE.test(normalizeEmail(f.email))) return setError("validation.email");
    if (limited && !f.brand_ids.length) return setError("validation.brandsRequired");
    const r = f.id
      ? await run("patch", `/app/members/${f.id}`, { role: f.role, all_brands: !limited, ...(limited ? { brand_ids: f.brand_ids } : {}) })
      : await run<{ email_sent?: boolean }>("post", "/app/invites", { email: normalizeEmail(f.email), role: f.role, ...(limited ? { brand_ids: f.brand_ids } : {}) });
    if (!r) return;
    if (!f.id) {
      const to = normalizeEmail(f.email);
      setSent(r.email_sent === false ? null : to);
      setUnsent(r.email_sent === false ? to : null);
    }
    setF(null);
    setN((x) => x + 1);
    void invites.reload();
  };
  const roles = myRole === "owner" && f?.id ? (["owner", ...INVITE_ROLES] as TenantRole[]) : INVITE_ROLES;
  return (
    <div className="portal-page">
      <PageHeader title={t("nav.team")} subtitle={t("team.sub")} actions={<Button className="gp-btn-primary" onClick={() => open()}><UserPlus /> {t("team.invite")}</Button>} />
      {sent ? <Toast onClose={() => setSent(null)}>{t("team.sent", { email: sent })}</Toast> : null}
      <ErrorNote error={unsent ? "team.notSent" : null} opts={{ email: unsent }} />
      <ServerGrid<MemberRow>
        grid="members"
        reloadToken={n}
        rowKey={(m) => m.id}
        onRowClick={open}
        filters={[{ key: "role", label: t("team.role"), options: ["owner", ...INVITE_ROLES].map((v) => ({ value: v, label: t(`role.${v}`) })) }]}
        columns={[
          { key: "name", label: t("team.name"), sortable: true, sticky: true, render: (m) => <strong>{m.full_name || m.email}</strong> },
          { key: "email", label: t("team.email"), sortable: true },
          { key: "role", label: t("team.role"), sortable: true, render: (m) => <StatusBadge value={m.role} labelKey={`role.${m.role}`} /> },
          { key: "brands", label: t("nav.brands"), render: (m) => (m.all_brands ? t("team.allBrands") : m.brand_ids.map((id) => brands.find((b) => b.id === id)?.name).filter(Boolean).join(", ") || "–") },
          { key: "last_login_at", label: t("team.lastLogin"), sortable: true, render: (m) => formatDate(m.last_login_at, i18n.language, true) },
        ]}
        mobileCard={(m) => <button type="button" className="gp-mobile-card" onClick={() => open(m)}><div className="gp-mobile-card-top"><strong>{m.full_name || m.email}</strong><StatusBadge value={m.role} labelKey={`role.${m.role}`} /></div><span className="break-all">{m.email}</span></button>}
      />
      {invites.data?.items.length ? (
        <Card title={t("team.pending")} className="mt-6">
          <ul className="gp-list">
            {invites.data.items.map((i) => (
              <li key={i.id}><div className="min-w-0"><strong className="break-all">{i.email}</strong><span>{t(`role.${i.role}`)} · {t("team.expires", { date: formatDate(i.expires_at, i18n.language) })}</span></div><button type="button" className="gp-link-btn danger" onClick={() => void run("delete", `/app/invites/${i.id}`).then(() => invites.reload())}>{t("team.cancelInvite")}</button></li>
            ))}
          </ul>
        </Card>
      ) : null}
      <SideDrawer
        open={Boolean(f)}
        busy={busy}
        onClose={() => setF(null)}
        title={f?.id ? f.name : t("team.invite")}
        subtitle={f?.id ? f.email : t("team.inviteSub")}
        icon={<Users size={18} />}
        footer={
          <div className="flex flex-wrap gap-2">
            <Button className="gp-btn-primary" disabled={busy} onClick={() => void submit()}>{busy ? t("common.saving") : t(f?.id ? "common.save" : "team.sendInvite")}</Button>
            {f?.id ? <Button variant="outline" disabled={busy} onClick={async () => { if (await run("patch", `/app/members/${f.id}`, { remove: true })) { setF(null); setN((x) => x + 1); } }}>{t("team.remove")}</Button> : null}
          </div>
        }
      >
        {f ? (
          <div className="gp-form">
            <ErrorNote error={error} />
            {!f.id ? <Field label={t("team.email")}><input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field> : null}
            <div className="grid gap-2" role="radiogroup" aria-label={t("team.role")}>
              {roles.map((r) => <button key={r} type="button" role="radio" aria-checked={f.role === r} className="gp-choice" onClick={() => setF({ ...f, role: r })}><strong className="text-sm">{t(`role.${r}`)}</strong><span className="gp-muted text-xs">{t(`roleSub.${r}`)}</span></button>)}
            </div>
            {reach && f.role !== "owner" && f.role !== "client" ? <label className="gp-switch"><input type="checkbox" checked={f.all} onChange={(e) => setF({ ...f, all: e.target.checked })} /><span>{t("team.allBrands")}</span></label> : null}
            {limited ? (
              <fieldset className="grid gap-2"><legend className="mb-1 text-sm font-semibold">{t("team.whichBrands")}</legend>
                {brands.map((b) => <label key={b.id} className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5 accent-[hsl(var(--brand))]" checked={f.brand_ids.includes(b.id)} onChange={() => setF({ ...f, brand_ids: f.brand_ids.includes(b.id) ? f.brand_ids.filter((x) => x !== b.id) : [...f.brand_ids, b.id] })} />{b.name}</label>)}
              </fieldset>
            ) : null}
          </div>
        ) : null}
      </SideDrawer>
    </div>
  );
}
