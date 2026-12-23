/**
 * Shared API contract (types + small pure helpers) between client/ and api/.
 * api/index.ts may only `import type` from here (Vercel bundles that one file), so the permission
 * matrix and credit costs are mirrored inline in api/index.ts. api/permissions.test.ts fails if they drift.
 */

// ─── Roles ─────────────────────────────────────────────────────────────────────
/** Platform (Command Center) roles. NULL = regular user. */
export type PlatformRole = "owner" | "admin" | "support" | "finance";
/** Per-tenant roles. `client` = outside approver, always limited to specific brands. */
export type TenantRole = "owner" | "admin" | "editor" | "viewer" | "client";

export type PlatformPerm =
  | "overview"
  | "tenants.read"
  | "tenants.write"
  | "credits.grant"
  | "users.read"
  | "users.write"
  | "users.roles"
  | "waitlist.manage"
  | "publishing.read"
  | "publishing.retry"
  | "usage.read"
  | "payments.read"
  | "plans.write"
  | "emails.read"
  | "audit.read"
  | "settings.write";

export const PLATFORM_PERMS: Record<PlatformPerm, PlatformRole[]> = {
  overview: ["owner", "admin", "support", "finance"],
  "tenants.read": ["owner", "admin", "support", "finance"],
  "tenants.write": ["owner", "admin"],
  "credits.grant": ["owner", "admin"],
  "users.read": ["owner", "admin", "support"],
  "users.write": ["owner", "admin"],
  "users.roles": ["owner"],
  "waitlist.manage": ["owner", "admin"],
  "publishing.read": ["owner", "admin", "support"],
  "publishing.retry": ["owner", "admin"],
  "usage.read": ["owner", "admin", "finance"],
  "payments.read": ["owner", "admin", "finance"],
  "plans.write": ["owner"],
  "emails.read": ["owner", "admin", "support"],
  "audit.read": ["owner", "admin"],
  "settings.write": ["owner"],
};

export type TenantPerm =
  | "tenant.settings"
  | "billing.manage"
  | "members.manage"
  | "brands.manage"
  | "accounts.connect"
  | "posts.read"
  | "posts.write"
  | "posts.approve"
  | "studio.use"
  | "insights.read"
  | "inbox.read"
  | "inbox.reply";

export const TENANT_PERMS: Record<TenantPerm, TenantRole[]> = {
  "tenant.settings": ["owner", "admin"],
  "billing.manage": ["owner"],
  "members.manage": ["owner", "admin"],
  "brands.manage": ["owner", "admin"],
  "accounts.connect": ["owner", "admin"],
  "posts.read": ["owner", "admin", "editor", "viewer", "client"],
  "posts.write": ["owner", "admin", "editor"],
  "posts.approve": ["owner", "admin", "client"],
  "studio.use": ["owner", "admin", "editor"],
  "insights.read": ["owner", "admin", "editor", "viewer", "client"],
  "inbox.read": ["owner", "admin", "editor", "viewer"],
  "inbox.reply": ["owner", "admin", "editor"],
};

export function platformCan(role: PlatformRole | null | undefined, perm: PlatformPerm): boolean {
  return Boolean(role && PLATFORM_PERMS[perm]?.includes(role));
}
export function tenantCan(role: TenantRole | null | undefined, perm: TenantPerm): boolean {
  return Boolean(role && TENANT_PERMS[perm]?.includes(role));
}

// ─── AI credits (mirrored in api/index.ts) ─────────────────────────────────────
export type AiKind = "caption" | "image" | "remove_bg" | "upscale" | "video" | "plan" | "reply";
export const CREDIT_COSTS: Record<AiKind, number> = { caption: 1, reply: 1, remove_bg: 2, upscale: 2, image: 4, plan: 20, video: 60 };

// ─── Grid (server-side filter / sort / search / pagination) ────────────────────
export type SortDir = "ASC" | "DESC";
export interface PaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
export interface GridQuery {
  page: number;
  limit: number;
  sortBy?: string;
  sortDir?: SortDir;
  q?: string;
  /** Whitelisted enum filters, e.g. { status: "active" } ("" / "all" = no filter). */
  filters?: Record<string, string>;
}
export interface GridResponse<T> {
  ok: true;
  items: T[];
  pagination: PaginationInfo;
}
/** Serialize a GridQuery into the flat query string every grid endpoint accepts. */
export function gridQueryToParams(q: GridQuery): Record<string, string | number> {
  const out: Record<string, string | number> = { page: q.page, limit: q.limit };
  if (q.sortBy) out.sort_by = q.sortBy;
  if (q.sortDir) out.sort_dir = q.sortDir;
  if (q.q?.trim()) out.q = q.q.trim();
  for (const [k, v] of Object.entries(q.filters ?? {})) if (v && v !== "all") out[k] = v;
  return out;
}

// ─── Session ───────────────────────────────────────────────────────────────────
export type Locale = "en" | "es";
export type TenantStatus = "active" | "suspended" | "archived";
export type PlanKey = "free" | "pro" | "agency" | "enterprise";
export type SignupMode = "open" | "waitlist";

export interface Membership {
  tenant_id: number;
  tenant_name: string;
  tenant_slug: string;
  tenant_status: TenantStatus;
  role: TenantRole;
  /** false = only the brands assigned to this member. */
  all_brands: boolean;
  /** Effective plan (grace-aware). */
  plan: PlanKey;
}
export interface SessionUser {
  id: number;
  public_id: string;
  email: string;
  full_name: string;
  locale: Locale;
  platform_role: PlatformRole | null;
  memberships: Membership[];
  active_tenant_id: number | null;
}

export interface PlanInfo {
  plan_key: PlanKey;
  name: string;
  price_cents: number;
  currency: string;
  is_public: boolean;
  max_brands: number;
  max_accounts: number;
  max_seats: number;
  /** 0 = unlimited. */
  max_posts_month: number;
  monthly_credits: number;
  stripe_price_id?: string | null;
}
export interface PublicConfig {
  signup_mode: SignupMode;
  plans: PlanInfo[];
}

// ─── Brands and accounts ───────────────────────────────────────────────────────
export type SocialNetwork = "facebook" | "instagram";
export type SocialAccountStatus = "active" | "reconnect_required" | "disconnected";
export interface BrandKit {
  colors: string[];
  voice: string;
  audience: string;
  avoid: string;
  logo_url: string | null;
  font: string | null;
}
export interface BrandRow {
  id: number;
  name: string;
  industry: string | null;
  timezone: string;
  language: Locale;
  require_approval: boolean;
  status: "active" | "archived";
  weekly_goal: number;
  kit: BrandKit;
  account_count: number;
  pending_count: number;
  scheduled_count: number;
  created_at: string;
}
export interface SocialAccountRow {
  id: number;
  brand_id: number;
  brand_name: string;
  network: SocialNetwork;
  name: string;
  username: string | null;
  picture_url: string | null;
  status: SocialAccountStatus;
  last_error: string | null;
  last_checked_at: string | null;
}
export interface MetaCandidate {
  key: string;
  network: SocialNetwork;
  name: string;
  username: string | null;
  picture_url: string | null;
}
export interface SocialStatus {
  meta: boolean;
  encryption: boolean;
  blob: boolean;
  ai_text: boolean;
  ai_media: boolean;
}

// ─── Posts ─────────────────────────────────────────────────────────────────────
export type PostType = "post" | "carousel" | "reel" | "story";
export type PostStatus = "draft" | "pending_approval" | "scheduled" | "publishing" | "published" | "partially_failed" | "failed" | "canceled";
export type TargetStatus = "pending" | "processing" | "published" | "failed" | "canceled";
export const POST_TYPES: PostType[] = ["post", "carousel", "reel", "story"];
export const POST_STATUSES: PostStatus[] = ["draft", "pending_approval", "scheduled", "publishing", "published", "partially_failed", "failed", "canceled"];
export const EDITABLE_STATUSES: PostStatus[] = ["draft", "pending_approval", "scheduled", "failed"];

export interface PostMedia {
  kind: "image" | "video";
  url: string;
  mime_type?: string | null;
}
export interface PostTarget {
  id: number;
  account_id: number;
  network: SocialNetwork;
  account_name: string;
  status: TargetStatus;
  permalink: string | null;
  last_error: string | null;
  attempts: number;
  published_at: string | null;
}
export interface PostRow {
  id: number;
  brand_id: number;
  brand_name: string;
  brand_timezone: string;
  post_type: PostType;
  caption: string;
  link_url: string | null;
  status: PostStatus;
  /** Goes up with every edit. Send it back when saving or reviewing. */
  revision: number;
  scheduled_at: string | null;
  created_by_name: string | null;
  created_at: string;
  media: PostMedia[];
  targets: PostTarget[];
}
export interface PostReview {
  id: number;
  decision: "approved" | "changes_requested";
  reviewer: string;
  comment: string | null;
  created_at: string;
}
export interface PostDetail extends PostRow {
  reviews: PostReview[];
}
export type PostAction = "draft" | "schedule" | "publish_now";
export interface PostInput {
  brand_id: number;
  post_type: PostType;
  caption: string;
  link_url?: string | null;
  media: PostMedia[];
  account_ids: number[];
  scheduled_at?: string | null;
  action: PostAction;
  revision?: number;
}
export interface ApprovalLinkRow {
  id: number;
  brand_id: number;
  brand_name: string;
  label: string;
  expires_at: string;
  revoked_at: string | null;
  last_used_at: string | null;
  created_at: string;
}
export interface PublicReview {
  brand_name: string;
  label: string;
  expires_at: string;
  timezone: string;
  posts: Array<Pick<PostRow, "id" | "post_type" | "caption" | "scheduled_at" | "status" | "revision" | "media"> & { networks: SocialNetwork[]; account_name: string }>;
}

// ─── Media, studio, AI ─────────────────────────────────────────────────────────
export interface MediaRow {
  id: number;
  brand_id: number;
  kind: "image" | "video";
  url: string;
  mime_type: string;
  filename: string;
  source: "upload" | "studio" | "ai";
  size_bytes: number;
  created_at: string;
}
export type DesignFormat = "square" | "portrait" | "story";
export const DESIGN_SIZES: Record<DesignFormat, { w: number; h: number }> = {
  square: { w: 1080, h: 1080 },
  portrait: { w: 1080, h: 1350 },
  story: { w: 1080, h: 1920 },
};
export type DesignLayer =
  | { id: string; type: "text"; x: number; y: number; width: number; rotation: number; text: string; fontSize: number; fontFamily: string; bold: boolean; align: "left" | "center" | "right"; fill: string }
  | { id: string; type: "rect" | "ellipse"; x: number; y: number; width: number; height: number; rotation: number; fill: string; opacity: number; radius: number }
  | { id: string; type: "image"; x: number; y: number; width: number; height: number; rotation: number; src: string; opacity: number };
export interface DesignDoc {
  format: DesignFormat;
  background: string;
  layers: DesignLayer[];
}
export interface DesignRow {
  id: number;
  brand_id: number;
  name: string;
  format: DesignFormat;
  preview_url: string | null;
  revision: number;
  updated_at: string;
}
export type AiJobStatus = "queued" | "running" | "succeeded" | "failed";
export interface AiJobRow {
  id: number;
  brand_id: number | null;
  kind: AiKind;
  status: AiJobStatus;
  credits: number;
  prompt: string | null;
  output: { media?: MediaRow[]; text?: string[] } | null;
  error: string | null;
  created_at: string;
}
export interface AiStatus {
  text: boolean;
  media: boolean;
  balance: number;
  monthly_credits: number;
  costs: Record<AiKind, number>;
}
export type AiTextMode = "caption" | "variants" | "hooks" | "hashtags" | "rewrite";
export interface PlanItem {
  date: string;
  time: string;
  post_type: PostType;
  topic: string;
  caption: string;
  visual_brief: string;
}
export interface ContentPlanRow {
  id: number;
  brand_id: number;
  brand_name: string;
  month: string;
  goal: string;
  status: "ready" | "applied";
  items: PlanItem[];
  created_at: string;
}

// ─── Insights and inbox ────────────────────────────────────────────────────────
export interface InsightsResponse {
  totals: { reach: number; views: number; interactions: number; posts: number; followers: number };
  previous: { reach: number; views: number; interactions: number; posts: number };
  daily: Array<{ day: string; reach: number; views: number; interactions: number }>;
  top_posts: Array<{ post_id: number; caption: string; post_type: PostType; network: SocialNetwork; permalink: string | null; reach: number; interactions: number }>;
  best_times: BestTime[];
}
/** weekday 0 = Sunday, in the brand's timezone. */
export interface BestTime {
  weekday: number;
  hour: number;
  score: number;
  posts: number;
}
export interface InboxRow {
  id: number;
  brand_id: number;
  brand_name: string;
  network: SocialNetwork;
  account_name: string;
  author_name: string;
  message: string;
  status: "open" | "replied" | "archived";
  reply_text: string | null;
  permalink: string | null;
  commented_at: string;
}

// ─── Workspace ─────────────────────────────────────────────────────────────────
export interface MemberRow {
  id: number;
  user_id: number;
  full_name: string;
  email: string;
  role: TenantRole;
  all_brands: boolean;
  brand_ids: number[];
  last_login_at: string | null;
  created_at: string;
}
export interface InviteRow {
  id: number;
  email: string;
  role: TenantRole;
  expires_at: string;
  created_at: string;
}
export interface InvitePreview {
  tenant_name: string;
  role: TenantRole;
  email: string;
  invited_by: string;
}
export interface LimitUsage {
  used: number;
  max: number;
}
export interface BillingOverview {
  plan: PlanInfo;
  billing_plan: PlanKey;
  subscription_status: string;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  payments_ready: boolean;
  usage: { brands: LimitUsage; accounts: LimitUsage; seats: LimitUsage; posts: LimitUsage };
  credits: { balance: number; monthly: number; extra: number };
  plans: PlanInfo[];
}
export interface CreditRow {
  id: number;
  delta: number;
  reason: string;
  user_name: string | null;
  created_at: string;
}
export interface ApiTokenRow {
  id: number;
  name: string;
  prefix: string;
  last_used_at: string | null;
  created_at: string;
}
export interface NotificationRow {
  id: number;
  kind: string;
  data: Record<string, unknown>;
  link: string | null;
  read_at: string | null;
  created_at: string;
}
export interface DashboardResponse {
  kpis: { scheduled: number; pending: number; published_30d: number; failed: number; credits: number };
  week: Array<{ day: string; count: number }>;
  upcoming: PostRow[];
  attention: { accounts: SocialAccountRow[]; failed: PostRow[] };
  checklist: { brand: boolean; account: boolean; post: boolean; team: boolean };
}

// ─── Wizard ────────────────────────────────────────────────────────────────────
export type BusinessType = "creator" | "business" | "agency";
export const WIZARD_STEPS = ["type", "brand", "voice", "schedule", "team", "account", "launch"] as const;
export type WizardStep = (typeof WIZARD_STEPS)[number];
export interface WizardData {
  business_type: BusinessType | null;
  workspace_name: string;
  brand_name: string;
  industry: string;
  timezone: string;
  /** null = the language the person is reading in. */
  language: Locale | null;
  voice: string;
  audience: string;
  colors: string[];
  weekly_goal: number;
  days: number[];
  time: string;
  require_approval: boolean;
  invites: Array<{ email: string; role: TenantRole }>;
}
export interface WizardDraft {
  step: WizardStep;
  data: WizardData;
}
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const normalizeEmail = (v: string) => v.trim().toLowerCase();

// ─── Command Center ────────────────────────────────────────────────────────────
export interface AdminTenantRow {
  id: number;
  name: string;
  slug: string;
  status: TenantStatus;
  plan: PlanKey;
  owner_email: string | null;
  subscription_status: string;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  max_brands: number | null;
  max_accounts: number | null;
  max_seats: number | null;
  member_count: number;
  brand_count: number;
  account_count: number;
  post_count: number;
  credits: number;
  created_at: string;
}
export interface AdminTenantDetail {
  tenant: AdminTenantRow;
  members: Array<{ id: number; user_id: number; email: string; full_name: string; role: TenantRole }>;
  brands: Array<{ id: number; name: string; status: string; account_count: number; post_count: number }>;
  accounts: Array<{ id: number; name: string; network: SocialNetwork; status: SocialAccountStatus; last_error: string | null }>;
}
export interface AdminUserRow {
  id: number;
  email: string;
  full_name: string;
  platform_role: PlatformRole | null;
  status: "active" | "suspended";
  tenant_count: number;
  last_login_at: string | null;
  created_at: string;
}
export interface WaitlistRow {
  id: number;
  email: string;
  name: string | null;
  business_type: string | null;
  status: "waiting" | "approved" | "rejected";
  created_at: string;
}
export interface PublishingRow {
  id: number;
  post_id: number;
  tenant_name: string;
  brand_name: string;
  account_name: string;
  network: SocialNetwork;
  post_type: PostType;
  status: TargetStatus;
  attempts: number;
  last_error: string | null;
  scheduled_at: string | null;
  published_at: string | null;
}
export interface AiUsageRow {
  id: number;
  tenant_name: string;
  user_email: string | null;
  kind: AiKind;
  status: AiJobStatus;
  credits: number;
  error: string | null;
  created_at: string;
}
export interface PaymentRow {
  id: number;
  tenant_name: string;
  amount_cents: number;
  currency: string;
  status: "pending" | "succeeded" | "failed" | "refunded";
  provider_payment_id: string;
  hosted_invoice_url: string | null;
  created_at: string;
}
export interface EmailLogRow {
  id: number;
  tenant_name: string | null;
  to_email: string;
  template: string;
  status: "sent" | "failed" | "dry_run";
  error: string | null;
  created_at: string;
}
export interface AuditRow {
  id: number;
  tenant_name: string | null;
  actor_email: string | null;
  action: string;
  entity: string;
  entity_id: string | null;
  meta: Record<string, unknown> | null;
  created_at: string;
}
export interface CommandCenterOverview {
  kpis: {
    tenants: number;
    active_tenants: number;
    new_tenants_30d: number;
    users: number;
    brands: number;
    accounts: number;
    accounts_broken: number;
    published_7d: number;
    failed_7d: number;
    queue: number;
    credits_30d: number;
    ai_failed_7d: number;
    emails_failed_7d: number;
    subscriptions: number;
    past_due: number;
    mrr_cents: number;
    revenue_30d_cents: number;
    waitlist: number;
  };
  signups_by_day: Array<{ day: string; tenants: number; users: number }>;
  publishing_by_day: Array<{ day: string; published: number; failed: number }>;
  plan_mix: Array<{ plan: PlanKey; count: number }>;
  services: SocialStatus & { email: boolean; payments: boolean; cron: boolean };
  recent_tenants: AdminTenantRow[];
  recent_audit: AuditRow[];
}

export function formatMoney(cents: number, currency = "usd"): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: currency.toUpperCase(), minimumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);
}
