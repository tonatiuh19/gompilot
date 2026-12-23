/** One healthy answer for every GET the portal makes. */
import { account, brand, grid, post } from "./render";

const plan = { plan_key: "free", name: "Free", price_cents: 0, currency: "usd", is_public: true, max_brands: 1, max_accounts: 2, max_seats: 2, max_posts_month: 15, monthly_credits: 10 };
const use = { used: 1, max: 2 };
const day = (d: string) => ({ day: d, tenants: 1, users: 2 });
export const API: Record<string, object> = {
  "/app/dashboard": { kpis: { scheduled: 2, pending: 1, published_30d: 4, failed: 1, credits: 9 }, week: [{ day: "2026-12-22", count: 2 }], upcoming: [post()], attention: { accounts: [account({ status: "reconnect_required" })], failed: [] }, checklist: { brand: true, account: false, post: false, team: false } },
  "/app/notifications": { unread: 1, items: [{ id: 1, kind: "review_approved", data: { reviewer: "Ana", brand: "Café" }, link: "/app/posts/40", read_at: null, created_at: "2026-12-01T00:00:00.000Z" }] },
  "/app/brands": { items: [brand()] },
  "/app/accounts": { items: [account()] },
  "/app/status": { status: { meta: true, encryption: true, blob: true, ai_text: true, ai_media: true }, insights: true },
  "/app/posts": grid([post()]),
  "/app/calendar": { items: [post()] },
  "/app/approval-links": grid([]),
  "/app/ai/status": { text: true, media: true, balance: 9, monthly_credits: 10, costs: {} },
  "/app/ai/jobs": grid([]),
  "/app/plans": grid([{ id: 2, brand_id: 3, brand_name: "Café Nube", month: "2027-01", goal: "Breakfast", status: "ready", items: [], created_at: "2026-12-01T00:00:00.000Z" }]),
  "/app/designs": grid([{ id: 5, brand_id: 3, name: "Promo", format: "square", preview_url: null, updated_at: "2026-12-01T00:00:00.000Z" }]),
  "/app/media": grid([]),
  "/app/insights": { totals: { reach: 120, views: 200, interactions: 12, posts: 3, followers: 50 }, previous: { reach: 100, views: 0, interactions: 0, posts: 0 }, daily: [{ day: "2026-12-01", reach: 120, views: 200, interactions: 12 }], top_posts: [], best_times: [{ weekday: 1, hour: 11, score: 4.2, posts: 6 }] },
  "/app/inbox": grid([]),
  "/app/members": grid([]),
  "/app/invites": { items: [] },
  "/app/tokens": { items: [] },
  "/app/billing": { plan, billing_plan: "free", subscription_status: "none", current_period_end: null, cancel_at_period_end: false, payments_ready: true, usage: { brands: use, accounts: use, seats: use, posts: { used: 1, max: 0 } }, credits: { balance: 9, monthly: 9, extra: 0 }, plans: [plan, { ...plan, plan_key: "pro", name: "Pro", price_cents: 2900 }] },
  "/app/billing/credits": grid([]),
  "/admin/overview": {
    kpis: { tenants: 7, active_tenants: 6, new_tenants_30d: 2, users: 12, brands: 9, accounts: 8, accounts_broken: 1, published_7d: 30, failed_7d: 2, queue: 5, credits_30d: 300, ai_failed_7d: 0, emails_failed_7d: 0, subscriptions: 3, past_due: 0, mrr_cents: 13700, revenue_30d_cents: 13700, waitlist: 4 },
    signups_by_day: [day("2026-12-01")], publishing_by_day: [{ day: "2026-12-01", published: 3, failed: 1 }], plan_mix: [{ plan: "free", count: 4 }],
    services: { meta: false, encryption: true, blob: true, ai_text: true, ai_media: false, email: true, payments: true, cron: true }, recent_tenants: [], recent_audit: [],
  },
  "/admin/plans": { items: [plan] },
  "/admin/settings": { items: [{ setting_key: "signup_mode", setting_value: "open" }, { setting_key: "session_days", setting_value: "30" }] },
  "/admin/email-previews": { items: [{ key: "otp", subject: "Your code" }] },
  "/admin/email-previews/otp": { subject: "Your code", html: "<p>x</p>", text: "x" },
  ...Object.fromEntries(["tenants", "users", "waitlist", "publishing", "ai-usage", "payments", "emails", "audit"].map((p) => [`/admin/${p}`, grid([])])),
};
