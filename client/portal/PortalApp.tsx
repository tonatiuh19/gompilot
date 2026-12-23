/** Everything behind the marketing site. Loaded on demand so the landing page stays light. */
import "@/i18n";
import "@/portal.css";
import { Suspense, lazy, useEffect } from "react";
import { Provider } from "react-redux";
import { Route, Routes, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import AppErrorBoundary from "@/components/AppErrorBoundary";
import { syncDocumentLang } from "@/i18n";
import { lazyImport } from "@/lib/chunkReload";
import { store } from "@/store";
import AppLayout from "@/pages/app/AppLayout";
import Dashboard from "@/pages/app/Dashboard";
import Login from "@/pages/public/Login";
import Wizard from "@/pages/public/Wizard";
import Invite from "@/pages/public/Invite";
import Review from "@/pages/public/Review";
import NotFound from "@/pages/NotFound";

const Posts = lazy(lazyImport(() => import("@/pages/app/Posts")));
const PostEditor = lazy(lazyImport(() => import("@/pages/app/PostEditor")));
const Calendar = lazy(lazyImport(() => import("@/pages/app/Calendar")));
const Approvals = lazy(lazyImport(() => import("@/pages/app/Approvals")));
const AiCreate = lazy(lazyImport(() => import("@/pages/app/AiCreate")));
const Plans = lazy(lazyImport(() => import("@/pages/app/Plans")));
const Studio = lazy(lazyImport(() => import("@/pages/app/Studio")));
const StudioEditor = lazy(lazyImport(() => import("@/pages/app/StudioEditor")));
const Library = lazy(lazyImport(() => import("@/pages/app/Library")));
const Inbox = lazy(lazyImport(() => import("@/pages/app/Inbox")));
const Insights = lazy(lazyImport(() => import("@/pages/app/Insights")));
const Accounts = lazy(lazyImport(() => import("@/pages/app/Accounts")));
const Brands = lazy(lazyImport(() => import("@/pages/app/Brands")));
const Team = lazy(lazyImport(() => import("@/pages/app/Team")));
const Billing = lazy(lazyImport(() => import("@/pages/app/Billing")));
const Tokens = lazy(lazyImport(() => import("@/pages/app/Tokens")));
const Settings = lazy(lazyImport(() => import("@/pages/app/Settings")));
const Notifications = lazy(lazyImport(() => import("@/pages/app/Notifications")));
const Profile = lazy(lazyImport(() => import("@/pages/Profile")));
const AdminLayout = lazy(lazyImport(() => import("@/pages/admin/AdminLayout")));
const Overview = lazy(lazyImport(() => import("@/pages/admin/Overview")));
const Tenants = lazy(lazyImport(() => import("@/pages/admin/Tenants")));
const Users = lazy(lazyImport(() => import("@/pages/admin/Users")));
const PlansAdmin = lazy(lazyImport(() => import("@/pages/admin/PlansAdmin")));
const SettingsAdmin = lazy(lazyImport(() => import("@/pages/admin/SettingsAdmin")));
const EmailGallery = lazy(lazyImport(() => import("@/pages/admin/EmailGallery")));
const list = (name: "Waitlist" | "Publishing" | "AiUsage" | "Payments" | "Emails" | "Audit") => lazy(lazyImport(() => import("@/pages/admin/Lists").then((m) => ({ default: m[name] }))));
const Waitlist = list("Waitlist");
const Publishing = list("Publishing");
const AiUsage = list("AiUsage");
const Payments = list("Payments");
const Emails = list("Emails");
const Audit = list("Audit");

/** `?lang=es` from a Spanish marketing link switches the portal once and is remembered. */
function LangFromUrl() {
  const { i18n } = useTranslation();
  const [params] = useSearchParams();
  const lang = params.get("lang");
  useEffect(() => {
    if (lang === "es" || lang === "en") void i18n.changeLanguage(lang);
    syncDocumentLang();
    document.title = "Gompilot";
  }, [lang, i18n]);
  return null;
}
const Loading = () => <div className="portal-shell-loading" role="status"><span className="gp-spinner" aria-hidden /></div>;

export function PortalRoutes() {
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/start" element={<Wizard />} />
        <Route path="/invite/:token" element={<Invite />} />
        <Route path="/review/:token" element={<Review />} />
        <Route path="/app" element={<AppLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="posts" element={<Posts />} />
          <Route path="posts/:id" element={<PostEditor />} />
          <Route path="calendar" element={<Calendar />} />
          <Route path="approvals" element={<Approvals />} />
          <Route path="ai" element={<AiCreate />} />
          <Route path="plans" element={<Plans />} />
          <Route path="studio" element={<Studio />} />
          <Route path="studio/:id" element={<StudioEditor />} />
          <Route path="media" element={<Library />} />
          <Route path="inbox" element={<Inbox />} />
          <Route path="insights" element={<Insights />} />
          <Route path="accounts" element={<Accounts />} />
          <Route path="brands" element={<Brands />} />
          <Route path="team" element={<Team />} />
          <Route path="billing" element={<Billing />} />
          <Route path="tokens" element={<Tokens />} />
          <Route path="settings" element={<Settings />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="profile" element={<Profile />} />
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<Overview />} />
          <Route path="tenants" element={<Tenants />} />
          <Route path="users" element={<Users />} />
          <Route path="waitlist" element={<Waitlist />} />
          <Route path="publishing" element={<Publishing />} />
          <Route path="ai" element={<AiUsage />} />
          <Route path="emails" element={<Emails />} />
          <Route path="audit" element={<Audit />} />
          <Route path="payments" element={<Payments />} />
          <Route path="plans" element={<PlansAdmin />} />
          <Route path="email-gallery" element={<EmailGallery />} />
          <Route path="settings" element={<SettingsAdmin />} />
          <Route path="profile" element={<Profile />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  );
}

export default function PortalApp() {
  return (
    <AppErrorBoundary>
      <Provider store={store}>
        <LangFromUrl />
        <PortalRoutes />
      </Provider>
    </AppErrorBoundary>
  );
}
