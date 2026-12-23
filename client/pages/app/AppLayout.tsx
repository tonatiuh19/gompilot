import { BarChart3, Bell, Building2, CalendarDays, CheckCheck, CreditCard, FileText, Images, KeyRound, LayoutDashboard, Link2, MessageSquare, Palette, PenSquare, Settings, Sparkles, UserRound, Users, WandSparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { TENANT_PERMS, tenantCan, type NotificationRow, type TenantPerm } from "@shared/api";
import PortalShell, { type NavItem } from "@/components/portal/PortalShell";
import { useMembership, useResource } from "@/store/useResource";

const can = (p: TenantPerm) => TENANT_PERMS[p];
/** Workspace nav, split by category. Roles come from the shared permission matrix. */
export const APP_NAV: NavItem[] = [
  { to: "/app", end: true, labelKey: "nav.dashboard", tabLabelKey: "nav.home", icon: LayoutDashboard, section: "nav.sectionOverview" },
  { to: "/app/calendar", labelKey: "nav.calendar", icon: CalendarDays, roles: can("posts.read"), section: "nav.sectionContent" },
  { to: "/app/posts", labelKey: "nav.posts", icon: FileText, roles: can("posts.read"), section: "nav.sectionContent" },
  { to: "/app/approvals", labelKey: "nav.approvals", icon: CheckCheck, roles: can("posts.read"), section: "nav.sectionContent" },
  { to: "/app/ai", labelKey: "nav.ai", tabLabelKey: "nav.aiTab", icon: Sparkles, roles: can("studio.use"), section: "nav.sectionCreate" },
  { to: "/app/plans", labelKey: "nav.plans", icon: WandSparkles, roles: can("posts.write"), section: "nav.sectionCreate" },
  { to: "/app/studio", labelKey: "nav.studio", icon: Palette, roles: can("studio.use"), section: "nav.sectionCreate" },
  { to: "/app/media", labelKey: "nav.media", icon: Images, roles: can("posts.read"), section: "nav.sectionCreate" },
  { to: "/app/inbox", labelKey: "nav.inbox", icon: MessageSquare, roles: can("inbox.read"), section: "nav.sectionGrow" },
  { to: "/app/insights", labelKey: "nav.insights", icon: BarChart3, roles: can("insights.read"), section: "nav.sectionGrow" },
  { to: "/app/accounts", labelKey: "nav.accounts", icon: Link2, roles: can("inbox.read"), section: "nav.sectionSetup" },
  { to: "/app/brands", labelKey: "nav.brands", icon: Building2, roles: can("brands.manage"), section: "nav.sectionSetup" },
  { to: "/app/team", labelKey: "nav.team", icon: Users, roles: can("members.manage"), section: "nav.sectionSetup" },
  { to: "/app/billing", labelKey: "nav.billing", icon: CreditCard, roles: can("billing.manage"), section: "nav.sectionSetup" },
  { to: "/app/tokens", labelKey: "nav.tokens", icon: KeyRound, roles: can("tenant.settings"), section: "nav.sectionSetup" },
  { to: "/app/settings", labelKey: "nav.settings", icon: Settings, roles: can("tenant.settings"), section: "nav.sectionSetup" },
  { to: "/app/profile", labelKey: "nav.profile", icon: UserRound, section: "nav.sectionSetup" },
];

export function HeaderActions() {
  const { t } = useTranslation();
  const m = useMembership();
  const { data } = useResource<{ unread: number; items: NotificationRow[] }>(m ? "/app/notifications" : null);
  if (!m) return null;
  return (
    <span className="flex items-center gap-2">
      <Link to="/app/notifications" className="relative grid size-11 place-items-center rounded-full" aria-label={t("nav.notificationsN", { n: data?.unread ?? 0 })}>
        <Bell size={20} aria-hidden />
        {data?.unread ? <span className="absolute right-1 top-1 grid min-w-4 place-items-center rounded-full bg-magenta px-1 text-[10px] font-bold text-white">{data.unread > 99 ? "99+" : data.unread}</span> : null}
      </Link>
      {tenantCan(m.role, "posts.write") ? (
        <Link to="/app/posts/new" aria-label={t("nav.newPost")} className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-brand px-3 text-sm font-bold text-white min-[901px]:px-4">
          <PenSquare size={16} aria-hidden /> <span className="max-[900px]:hidden">{t("nav.newPost")}</span>
        </Link>
      ) : null}
    </span>
  );
}

export default function AppLayout() {
  return <PortalShell kind="app" titleKey="shell.workspaceTitle" nav={APP_NAV} tabs={["/app", "/app/calendar", "/app/approvals", "/app/ai"]} headerAction={<HeaderActions />} allow={(u) => u.memberships.length > 0} denyPath="/start" />;
}
