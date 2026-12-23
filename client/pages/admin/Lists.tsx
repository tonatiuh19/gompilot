/** Command Center lists that are a grid and little else. */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ExternalLink } from "lucide-react";
import { CREDIT_COSTS, formatMoney, platformCan, type AiKind, type AiUsageRow, type AuditRow, type EmailLogRow, type PaymentRow, type PublishingRow, type WaitlistRow } from "@shared/api";
import ServerGrid from "@/components/ServerGrid";
import { ErrorNote, PageHeader, StatusBadge, formatDate } from "@/components/kit";
import { AccountName } from "@/components/social/bits";
import { translateApiError } from "@/lib/api";
import { useAppSelector } from "@/store/hooks";
import { useSend } from "@/store/useResource";
import type { ReactNode } from "react";

function useHelpers() {
  const { t, i18n } = useTranslation();
  const role = useAppSelector((s) => s.auth.user?.platform_role);
  return {
    t,
    role,
    date: (v: string | null, time = true) => formatDate(v, i18n.language, time),
    statuses: (list: string[]) => ({ key: "status", label: t("common.status"), options: list.map((v) => ({ value: v, label: t(`status.${v}`) })) }),
    card: (title: ReactNode, badge: ReactNode, ...lines: ReactNode[]) => (
      <div className="gp-mobile-card">
        <div className="gp-mobile-card-top"><strong className="min-w-0 break-words">{title}</strong>{badge}</div>
        {lines.map((l, i) => <span key={i} className="break-words">{l}</span>)}
      </div>
    ),
  };
}
const Page = ({ title, sub, children }: { title: string; sub: string; children: ReactNode }) => {
  const { t } = useTranslation();
  return <div className="portal-page"><PageHeader kicker={t("shell.commandCenter")} title={t(title)} subtitle={t(sub)} />{children}</div>;
};

export function Waitlist() {
  const { t, date, statuses, card } = useHelpers();
  const [n, setN] = useState(0);
  const { run, busy, error } = useSend();
  const decide = (id: number, status: string) => void run("patch", `/admin/waitlist/${id}`, { status }).then((r) => r && setN((x) => x + 1));
  const actions = (r: WaitlistRow) => (
    <span className="flex gap-3">
      {r.status !== "approved" ? <button type="button" className="gp-link-btn" disabled={busy} onClick={() => decide(r.id, "approved")}>{t("admin.waitlist.approve")}</button> : null}
      {r.status === "waiting" ? <button type="button" className="gp-link-btn danger" disabled={busy} onClick={() => decide(r.id, "rejected")}>{t("admin.waitlist.reject")}</button> : null}
    </span>
  );
  return (
    <Page title="admin.nav.waitlist" sub="admin.waitlist.sub">
      <ErrorNote error={error} />
      <ServerGrid<WaitlistRow>
        grid="adminWaitlist"
        reloadToken={n}
        rowKey={(r) => r.id}
        filters={[statuses(["waiting", "approved", "rejected"]), { key: "business_type", label: t("admin.waitlist.type"), options: ["creator", "business", "agency"].map((v) => ({ value: v, label: t(`wizard.type.${v}`) })) }]}
        columns={[
          { key: "email", label: t("team.email"), sortable: true, sticky: true, render: (r) => <strong>{r.email}</strong> },
          { key: "name", label: t("team.name"), render: (r) => r.name ?? "–" },
          { key: "business_type", label: t("admin.waitlist.type"), render: (r) => (r.business_type ? t(`wizard.type.${r.business_type}`) : "–") },
          { key: "status", label: t("common.status"), sortable: true, render: (r) => <StatusBadge value={r.status} /> },
          { key: "created_at", label: t("common.created"), sortable: true, render: (r) => date(r.created_at) },
          { key: "actions", label: "", render: actions },
        ]}
        mobileCard={(r) => card(r.email, <StatusBadge value={r.status} />, r.name ?? "", date(r.created_at), actions(r))}
      />
    </Page>
  );
}

export function Publishing() {
  const { t, role, date, statuses, card } = useHelpers();
  const [n, setN] = useState(0);
  const { run, busy, error } = useSend();
  const retry = (r: PublishingRow) => (r.status === "failed" && platformCan(role, "publishing.retry") ? <button type="button" className="gp-link-btn" disabled={busy} onClick={() => void run("post", `/admin/publishing/${r.post_id}/retry`).then((x) => x && setN((y) => y + 1))}>{t("editor.retry")}</button> : null);
  return (
    <Page title="admin.nav.publishing" sub="admin.publishing.sub">
      <ErrorNote error={error} />
      <ServerGrid<PublishingRow>
        grid="adminPublishing"
        reloadToken={n}
        rowKey={(r) => r.id}
        filters={[statuses(["pending", "processing", "published", "failed", "canceled"]), { key: "network", label: t("inbox.network"), options: [{ value: "facebook", label: "Facebook" }, { value: "instagram", label: "Instagram" }] }]}
        columns={[
          { key: "tenant", label: t("admin.nav.tenants"), sortable: true, sticky: true, render: (r) => <strong>{r.tenant_name}</strong> },
          { key: "brand_name", label: t("common.brand") },
          { key: "account", label: t("inbox.account"), render: (r) => <AccountName network={r.network} name={r.account_name} /> },
          { key: "post_type", label: t("posts.col.type"), render: (r) => t(`postType.${r.post_type}`) },
          { key: "status", label: t("common.status"), sortable: true, render: (r) => <StatusBadge value={r.status} /> },
          { key: "attempts", label: t("admin.publishing.attempts"), sortable: true },
          { key: "last_error", label: t("admin.error"), wrap: true, render: (r) => <span className="line-clamp-2 max-w-xs">{r.last_error ?? "–"}</span> },
          { key: "scheduled_at", label: t("posts.col.when"), sortable: true, render: (r) => date(r.scheduled_at) },
          { key: "actions", label: "", render: retry },
        ]}
        mobileCard={(r) => card(r.tenant_name, <StatusBadge value={r.status} />, <AccountName network={r.network} name={r.account_name} />, r.last_error ?? date(r.scheduled_at), retry(r))}
      />
    </Page>
  );
}

export function AiUsage() {
  const { t, date, statuses, card } = useHelpers();
  return (
    <Page title="admin.nav.ai" sub="admin.ai.sub">
      <ServerGrid<AiUsageRow>
        grid="adminAi"
        rowKey={(r) => r.id}
        filters={[statuses(["queued", "running", "succeeded", "failed"]), { key: "kind", label: t("aiPage.what"), options: (Object.keys(CREDIT_COSTS) as AiKind[]).map((v) => ({ value: v, label: t(`aiKind.${v}`) })) }]}
        columns={[
          { key: "tenant", label: t("admin.nav.tenants"), sortable: true, sticky: true, render: (r) => <strong>{r.tenant_name}</strong> },
          { key: "user_email", label: t("team.email"), render: (r) => r.user_email ?? "–" },
          { key: "kind", label: t("aiPage.what"), sortable: true, render: (r) => t(`aiKind.${r.kind}`) },
          { key: "status", label: t("common.status"), sortable: true, render: (r) => <StatusBadge value={r.status} /> },
          { key: "credits", label: t("aiPage.credits"), sortable: true },
          { key: "error", label: t("admin.error"), wrap: true, render: (r) => (r.error ? translateApiError(t, r.error) : "–") },
          { key: "id", label: t("common.date"), sortable: true, render: (r) => date(r.created_at) },
        ]}
        mobileCard={(r) => card(r.tenant_name, <StatusBadge value={r.status} />, `${t(`aiKind.${r.kind}`)} · ${t("ai.cost", { count: r.credits })}`, date(r.created_at))}
      />
    </Page>
  );
}

export function Payments() {
  const { t, date, statuses, card } = useHelpers();
  const invoice = (r: PaymentRow) => (r.hosted_invoice_url ? <a className="gp-link-btn" href={r.hosted_invoice_url} target="_blank" rel="noreferrer">{t("admin.payments.invoice")} <ExternalLink size={13} /></a> : null);
  return (
    <Page title="admin.nav.payments" sub="admin.payments.sub">
      <ServerGrid<PaymentRow>
        grid="adminPayments"
        rowKey={(r) => r.id}
        filters={[statuses(["pending", "succeeded", "failed", "refunded"])]}
        columns={[
          { key: "tenant", label: t("admin.nav.tenants"), sortable: true, sticky: true, render: (r) => <strong>{r.tenant_name}</strong> },
          { key: "amount", label: t("admin.payments.amount"), sortable: true, render: (r) => formatMoney(r.amount_cents, r.currency) },
          { key: "status", label: t("common.status"), sortable: true, render: (r) => <StatusBadge value={r.status} /> },
          { key: "provider_payment_id", label: "Stripe", render: (r) => <code className="text-xs">{r.provider_payment_id}</code> },
          { key: "created_at", label: t("common.date"), sortable: true, render: (r) => date(r.created_at) },
          { key: "invoice", label: "", render: invoice },
        ]}
        mobileCard={(r) => card(r.tenant_name, <StatusBadge value={r.status} />, formatMoney(r.amount_cents, r.currency), date(r.created_at), invoice(r))}
      />
    </Page>
  );
}

export function Emails() {
  const { t, date, statuses, card } = useHelpers();
  return (
    <Page title="admin.nav.emails" sub="admin.emails.sub">
      <ServerGrid<EmailLogRow>
        grid="adminEmails"
        rowKey={(r) => r.id}
        filters={[statuses(["sent", "failed", "dry_run"])]}
        columns={[
          { key: "to_email", label: t("admin.emails.to"), sortable: true, sticky: true, render: (r) => <strong>{r.to_email}</strong> },
          { key: "template", label: t("admin.emails.template"), sortable: true },
          { key: "status", label: t("common.status"), sortable: true, render: (r) => <StatusBadge value={r.status} /> },
          { key: "tenant_name", label: t("admin.nav.tenants"), render: (r) => r.tenant_name ?? "–" },
          { key: "error", label: t("admin.error"), wrap: true, render: (r) => r.error ?? "–" },
          { key: "id", label: t("common.date"), sortable: true, render: (r) => date(r.created_at) },
        ]}
        mobileCard={(r) => card(r.to_email, <StatusBadge value={r.status} />, r.template, date(r.created_at))}
      />
    </Page>
  );
}

export function Audit() {
  const { t, date, card } = useHelpers();
  return (
    <Page title="admin.nav.audit" sub="admin.audit.sub">
      <ServerGrid<AuditRow>
        grid="adminAudit"
        rowKey={(r) => r.id}
        filters={[{ key: "entity", label: t("admin.audit.entity"), options: ["user", "tenant", "brand", "account", "post", "member", "invite", "plan", "settings", "waitlist", "otp"].map((v) => ({ value: v, label: v })) }]}
        columns={[
          { key: "action", label: t("admin.audit.action"), sortable: true, sticky: true, render: (r) => <strong>{r.action}</strong> },
          { key: "actor", label: t("admin.audit.actor"), render: (r) => r.actor_email ?? t("admin.system") },
          { key: "tenant_name", label: t("admin.nav.tenants"), render: (r) => r.tenant_name ?? "–" },
          { key: "entity", label: t("admin.audit.entity"), render: (r) => `${r.entity}${r.entity_id ? ` #${r.entity_id}` : ""}` },
          { key: "meta", label: t("admin.audit.detail"), wrap: true, render: (r) => <code className="line-clamp-2 max-w-sm break-all text-xs">{r.meta ? JSON.stringify(r.meta) : "–"}</code> },
          { key: "id", label: t("common.date"), sortable: true, render: (r) => date(r.created_at) },
        ]}
        mobileCard={(r) => card(r.action, null, r.actor_email ?? t("admin.system"), date(r.created_at))}
      />
    </Page>
  );
}
