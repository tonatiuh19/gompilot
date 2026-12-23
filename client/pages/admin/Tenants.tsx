import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Building2, Coins } from "lucide-react";
import { platformCan, type AdminTenantDetail, type AdminTenantRow, type PlanKey, type TenantStatus } from "@shared/api";
import ServerGrid from "@/components/ServerGrid";
import { ErrorNote, Field, PageHeader, Spinner, StatusBadge, Toast, formatDate } from "@/components/kit";
import { AccountName } from "@/components/social/bits";
import { SideDrawer } from "@/components/portal/SideDrawer";
import { Button } from "@/components/ui/button";
import { useAppSelector } from "@/store/hooks";
import { useResource, useSend } from "@/store/useResource";

const PLANS: PlanKey[] = ["free", "pro", "agency", "enterprise"];
const subState = (r: AdminTenantRow) => (r.subscription_status === "active" && r.cancel_at_period_end ? "canceling" : r.subscription_status);

export default function Tenants() {
  const { t, i18n } = useTranslation();
  const [params, setParams] = useSearchParams();
  const [n, setN] = useState(0);
  const id = Number(params.get("open")) || null;
  const open = (r: AdminTenantRow) => setParams({ open: String(r.id) });
  return (
    <div className="portal-page">
      <PageHeader kicker={t("shell.commandCenter")} title={t("admin.nav.tenants")} subtitle={t("admin.tenants.sub")} />
      <ServerGrid<AdminTenantRow>
        grid="adminTenants"
        reloadToken={n}
        rowKey={(r) => r.id}
        onRowClick={open}
        searchPlaceholder={t("admin.tenants.search")}
        filters={[
          { key: "status", label: t("common.status"), options: ["active", "suspended", "archived"].map((v) => ({ value: v, label: t(`status.${v}`) })) },
          { key: "plan", label: t("admin.tenants.plan"), options: PLANS.map((v) => ({ value: v, label: t(`plan.${v}`) })) },
          { key: "subscription", label: t("admin.tenants.subscription"), options: ["active", "past_due", "canceled", "none"].map((v) => ({ value: v, label: t(`status.${v}`) })) },
        ]}
        columns={[
          { key: "name", label: t("admin.tenants.name"), sortable: true, sticky: true, render: (r) => <strong>{r.name}</strong> },
          { key: "owner_email", label: t("role.owner"), render: (r) => r.owner_email ?? "–" },
          { key: "status", label: t("common.status"), sortable: true, render: (r) => <StatusBadge value={r.status} /> },
          { key: "plan", label: t("admin.tenants.plan"), sortable: true, render: (r) => <StatusBadge value={r.plan} labelKey={`plan.${r.plan}`} /> },
          { key: "subscription", label: t("admin.tenants.subscription"), render: (r) => <StatusBadge value={subState(r)} /> },
          { key: "brand_count", label: t("nav.brands"), sortable: true },
          { key: "account_count", label: t("nav.accounts"), sortable: true },
          { key: "member_count", label: t("nav.team"), sortable: true },
          { key: "post_count", label: t("nav.posts"), sortable: true },
          { key: "credits", label: t("aiPage.credits") },
          { key: "created_at", label: t("common.created"), sortable: true, render: (r) => formatDate(r.created_at, i18n.language) },
        ]}
        mobileCard={(r) => <button type="button" className="gp-mobile-card" onClick={() => open(r)}><div className="gp-mobile-card-top"><strong>{r.name}</strong><StatusBadge value={r.plan} labelKey={`plan.${r.plan}`} /></div><span className="break-all">{r.owner_email ?? "–"}</span><span>{t("admin.tenants.line", { brands: r.brand_count, accounts: r.account_count, posts: r.post_count })}</span></button>}
      />
      <TenantDrawer id={id} onClose={() => setParams({})} onChanged={() => setN((x) => x + 1)} />
    </div>
  );
}

function TenantDrawer({ id, onClose, onChanged }: { id: number | null; onClose: () => void; onChanged: () => void }) {
  const { t } = useTranslation();
  const role = useAppSelector((s) => s.auth.user?.platform_role);
  const { fresh: d, loading, error, reload } = useResource<AdminTenantDetail>(id ? `/admin/tenants/${id}` : null);
  const write = platformCan(role, "tenants.write");
  const [f, setF] = useState<{ status: TenantStatus; plan_key: PlanKey; max_brands: string; max_accounts: string; max_seats: string } | null>(null);
  const [amount, setAmount] = useState("100");
  const [ok, setOk] = useState(false);
  const { run, busy, error: sendErr, setError } = useSend();
  const s = (v: number | null) => (v === null ? "" : String(v));
  useEffect(() => {
    if (d) setF({ status: d.tenant.status, plan_key: d.tenant.plan, max_brands: s(d.tenant.max_brands), max_accounts: s(d.tenant.max_accounts), max_seats: s(d.tenant.max_seats) });
    // Only when another workspace opens: giving credits reloads the numbers, not what is being typed.
  }, [d?.tenant.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setOk(false);
    setError(null);
  }, [id, setError]);
  const after = (r: unknown) => {
    if (!r) return;
    setOk(true);
    void reload();
    onChanged();
  };
  const lim = (v: string) => (v.trim() === "" ? null : Number(v));
  // Only what changed: re-sending an untouched plan would be refused for Stripe customers.
  const save = async () => f && d && after(await run("patch", `/admin/tenants/${d.tenant.id}`, { ...(f.status !== d.tenant.status ? { status: f.status } : {}), ...(f.plan_key !== d.tenant.plan ? { plan_key: f.plan_key } : {}), max_brands: lim(f.max_brands), max_accounts: lim(f.max_accounts), max_seats: lim(f.max_seats) }));
  return (
    <SideDrawer open={Boolean(id)} busy={busy} onClose={onClose} title={d?.tenant.name ?? t("common.loading")} subtitle={d?.tenant.owner_email} icon={<Building2 size={18} />}>
      {loading && !d ? <Spinner /> : null}
      <ErrorNote error={error ?? sendErr} />
      {ok ? <Toast onClose={() => setOk(false)}>{t("common.saved")}</Toast> : null}
      {d && f ? (
        <div className="gp-drawer-sections">
          <section>
            <h3>{t("admin.tenants.controls")}</h3>
            <fieldset disabled={!write || busy} className="gp-form gp-form-grid">
              <Field label={t("common.status")}><select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as TenantStatus })}>{["active", "suspended", "archived"].map((v) => <option key={v} value={v}>{t(`status.${v}`)}</option>)}</select></Field>
              <Field label={t("admin.tenants.plan")}><select value={f.plan_key} onChange={(e) => setF({ ...f, plan_key: e.target.value as PlanKey })}>{PLANS.map((v) => <option key={v} value={v}>{t(`plan.${v}`)}</option>)}</select></Field>
              {(["max_brands", "max_accounts", "max_seats"] as const).map((k) => <Field key={k} label={t(`admin.tenants.${k}`)}><input type="number" min={0} value={f[k]} placeholder={t("admin.tenants.fromPlan")} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></Field>)}
            </fieldset>
            {write ? <Button className="mt-3" disabled={busy} onClick={() => void save()}>{t("common.save")}</Button> : null}
          </section>
          <section>
            <h3>{t("aiPage.credits")}: {d.tenant.credits}</h3>
            {platformCan(role, "credits.grant") ? (
              <div className="flex flex-wrap items-end gap-2">
                <Field label={t("admin.tenants.grant")}><input type="number" min={1} max={100000} value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
                <Button variant="outline" disabled={busy || !(Number(amount) >= 1)} onClick={() => void run("post", `/admin/tenants/${d.tenant.id}/credits`, { amount: Math.floor(Number(amount)) }).then(after)}><Coins /> {t("admin.tenants.give")}</Button>
              </div>
            ) : null}
          </section>
          <section>
            <h3>{t("nav.team")} ({d.members.length})</h3>
            <ul className="gp-list">{d.members.map((m) => <li key={m.id}><div className="min-w-0"><strong>{m.full_name || m.email}</strong><span className="break-all">{m.email}</span></div><StatusBadge value={m.role} labelKey={`role.${m.role}`} /></li>)}</ul>
          </section>
          <section>
            <h3>{t("nav.brands")} ({d.brands.length})</h3>
            <ul className="gp-list">{d.brands.map((b) => <li key={b.id}><div><strong>{b.name}</strong><span>{t("admin.tenants.brandLine", { accounts: b.account_count, posts: b.post_count })}</span></div><StatusBadge value={b.status} /></li>)}</ul>
          </section>
          <section>
            <h3>{t("nav.accounts")} ({d.accounts.length})</h3>
            <ul className="gp-list">{d.accounts.map((a) => <li key={a.id}><div className="min-w-0"><strong><AccountName network={a.network} name={a.name} /></strong>{a.last_error ? <span className="break-words">{a.last_error}</span> : null}</div><StatusBadge value={a.status} /></li>)}</ul>
          </section>
        </div>
      ) : null}
    </SideDrawer>
  );
}
