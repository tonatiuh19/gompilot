import { Bot, Building2, CreditCard, Gauge, History, Layers, LayoutTemplate, ListChecks, Mail, Send, Settings, UserRound, Users } from "lucide-react";
import PortalShell, { type NavItem } from "@/components/portal/PortalShell";

/** Command Center nav, split by category like groundwork's AdminLayout. Items list in group order. */
export const ADMIN_NAV: NavItem[] = [
  { to: "/admin", end: true, labelKey: "admin.nav.overview", tabLabelKey: "nav.home", icon: Gauge, perm: "overview", section: "admin.nav.sectionOverview" },
  { to: "/admin/tenants", labelKey: "admin.nav.tenants", icon: Building2, perm: "tenants.read", section: "admin.nav.sectionCustomers" },
  { to: "/admin/users", labelKey: "admin.nav.users", icon: Users, perm: "users.read", section: "admin.nav.sectionCustomers" },
  { to: "/admin/waitlist", labelKey: "admin.nav.waitlist", icon: ListChecks, perm: "waitlist.manage", section: "admin.nav.sectionCustomers" },
  { to: "/admin/publishing", labelKey: "admin.nav.publishing", icon: Send, perm: "publishing.read", section: "admin.nav.sectionOperations" },
  { to: "/admin/ai", labelKey: "admin.nav.ai", icon: Bot, perm: "usage.read", section: "admin.nav.sectionOperations" },
  { to: "/admin/emails", labelKey: "admin.nav.emails", icon: Mail, perm: "emails.read", section: "admin.nav.sectionOperations" },
  { to: "/admin/audit", labelKey: "admin.nav.audit", icon: History, perm: "audit.read", section: "admin.nav.sectionOperations" },
  { to: "/admin/payments", labelKey: "admin.nav.payments", icon: CreditCard, perm: "payments.read", section: "admin.nav.sectionMoney" },
  { to: "/admin/plans", labelKey: "admin.nav.plans", icon: Layers, perm: "overview", section: "admin.nav.sectionMoney" },
  { to: "/admin/email-gallery", labelKey: "admin.nav.gallery", icon: LayoutTemplate, perm: "emails.read", section: "admin.nav.sectionPlatform" },
  { to: "/admin/settings", labelKey: "admin.nav.settings", icon: Settings, perm: "overview", section: "admin.nav.sectionPlatform" },
  { to: "/admin/profile", labelKey: "nav.profile", icon: UserRound, section: "admin.nav.sectionPlatform" },
];

export default function AdminLayout() {
  return <PortalShell kind="admin" titleKey="shell.commandCenter" nav={ADMIN_NAV} tabs={["/admin", "/admin/tenants", "/admin/users", "/admin/publishing"]} allow={(u) => Boolean(u.platform_role)} denyPath="/app" />;
}
