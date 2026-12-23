import { useState } from "react";
import { useTranslation } from "react-i18next";
import { UserPlus, Users as UsersIcon } from "lucide-react";
import { EMAIL_RE, normalizeEmail, platformCan, type AdminUserRow, type PlatformRole } from "@shared/api";
import ServerGrid from "@/components/ServerGrid";
import { ErrorNote, Field, PageHeader, StatusBadge, Toast, formatDate } from "@/components/kit";
import { SideDrawer } from "@/components/portal/SideDrawer";
import { Button } from "@/components/ui/button";
import { useAppSelector } from "@/store/hooks";
import { useSend } from "@/store/useResource";

const ROLES: PlatformRole[] = ["owner", "admin", "support", "finance"];
type Form = { id: number | null; email: string; full_name: string; platform_role: PlatformRole | ""; status: "active" | "suspended" };

export default function Users() {
  const { t, i18n } = useTranslation();
  const me = useAppSelector((s) => s.auth.user);
  const canRole = platformCan(me?.platform_role, "users.roles");
  const canWrite = platformCan(me?.platform_role, "users.write");
  const [f, setF] = useState<Form | null>(null);
  const [n, setN] = useState(0);
  const [ok, setOk] = useState(false);
  const { run, busy, error, setError } = useSend();
  const open = (u?: AdminUserRow) => {
    if (u && !canWrite) return;
    setError(null);
    setF(u ? { id: u.id, email: u.email, full_name: u.full_name, platform_role: u.platform_role ?? "", status: u.status } : { id: null, email: "", full_name: "", platform_role: "admin", status: "active" });
  };
  const submit = async () => {
    if (!f) return;
    if (!f.id && !EMAIL_RE.test(normalizeEmail(f.email))) return setError("validation.email");
    const self = f.id === me?.id;
    const r = f.id
      ? await run("patch", `/admin/users/${f.id}`, { full_name: f.full_name.trim(), ...(self ? {} : { status: f.status, ...(canRole ? { platform_role: f.platform_role || null } : {}) }) })
      : await run("post", "/admin/users/invite", { email: normalizeEmail(f.email), full_name: f.full_name.trim(), platform_role: f.platform_role });
    if (!r) return;
    setF(null);
    setOk(true);
    setN((x) => x + 1);
  };
  return (
    <div className="portal-page">
      <PageHeader kicker={t("shell.commandCenter")} title={t("admin.nav.users")} subtitle={t("admin.users.sub")} actions={canRole ? <Button className="gp-btn-primary" onClick={() => open()}><UserPlus /> {t("admin.users.add")}</Button> : null} />
      {ok ? <Toast onClose={() => setOk(false)}>{t("common.saved")}</Toast> : null}
      <ServerGrid<AdminUserRow>
        grid="adminUsers"
        reloadToken={n}
        rowKey={(u) => u.id}
        onRowClick={open}
        filters={[
          { key: "status", label: t("common.status"), options: ["active", "suspended"].map((v) => ({ value: v, label: t(`status.${v}`) })) },
          { key: "platform_role", label: t("admin.users.platformRole"), options: ROLES.map((v) => ({ value: v, label: t(`platformRole.${v}`) })) },
        ]}
        columns={[
          { key: "full_name", label: t("team.name"), sortable: true, sticky: true, render: (u) => <strong>{u.full_name || "–"}</strong> },
          { key: "email", label: t("team.email"), sortable: true },
          { key: "platform_role", label: t("admin.users.platformRole"), sortable: true, render: (u) => <StatusBadge value={u.platform_role} labelKey={`platformRole.${u.platform_role}`} /> },
          { key: "status", label: t("common.status"), sortable: true, render: (u) => <StatusBadge value={u.status} /> },
          { key: "tenant_count", label: t("admin.nav.tenants") },
          { key: "last_login_at", label: t("team.lastLogin"), sortable: true, render: (u) => formatDate(u.last_login_at, i18n.language, true) },
          { key: "created_at", label: t("common.created"), sortable: true, render: (u) => formatDate(u.created_at, i18n.language) },
        ]}
        mobileCard={(u) => <button type="button" className="gp-mobile-card" onClick={() => open(u)}><div className="gp-mobile-card-top"><strong>{u.full_name || u.email}</strong><StatusBadge value={u.platform_role ?? u.status} labelKey={u.platform_role ? `platformRole.${u.platform_role}` : undefined} /></div><span className="break-all">{u.email}</span></button>}
      />
      <SideDrawer open={Boolean(f)} busy={busy} onClose={() => setF(null)} title={f?.id ? f.full_name || f.email : t("admin.users.add")} subtitle={f?.id ? f.email : t("admin.users.addSub")} icon={<UsersIcon size={18} />} footer={<Button className="gp-btn-primary" disabled={busy || !f?.full_name.trim()} onClick={() => void submit()}>{t("common.save")}</Button>}>
        {f ? (
          <div className="gp-form">
            <ErrorNote error={error} />
            {!f.id ? <Field label={t("team.email")}><input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field> : null}
            <Field label={t("team.name")}><input value={f.full_name} maxLength={120} onChange={(e) => setF({ ...f, full_name: e.target.value })} /></Field>
            {canRole && f.id !== me?.id ? <Field label={t("admin.users.platformRole")} hint={f.platform_role ? t(`platformRoleSub.${f.platform_role}`) : undefined}><select value={f.platform_role} onChange={(e) => setF({ ...f, platform_role: e.target.value as Form["platform_role"] })}>{f.id ? <option value="">{t("admin.users.none")}</option> : null}{ROLES.map((r) => <option key={r} value={r}>{t(`platformRole.${r}`)}</option>)}</select></Field> : null}
            {f.id && f.id !== me?.id ? <Field label={t("common.status")}><select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as Form["status"] })}><option value="active">{t("status.active")}</option><option value="suspended">{t("status.suspended")}</option></select></Field> : null}
          </div>
        ) : null}
      </SideDrawer>
    </div>
  );
}
