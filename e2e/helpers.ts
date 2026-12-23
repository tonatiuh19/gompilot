import "dotenv/config";
import crypto from "node:crypto";
import type { BrowserContext } from "@playwright/test";
import { cleanupByPrefix, createIntegrationTestPool, fixturePrefix } from "../api/testDbCleanup";

export const pool = createIntegrationTestPool();
export const prefix = fixturePrefix(`pw${process.pid}`);
export const mail = (n: string) => `${prefix}${n}@example.com`;
const sha = (v: string) => crypto.createHash("sha256").update(v).digest("hex");
export const SHOTS = process.env.E2E_SHOTS || "test-results/shots";

export async function makeUser(name: string, platformRole: "owner" | "admin" | null = null) {
  const email = mail(name);
  const [r] = (await pool.query("INSERT INTO users (public_id, email, full_name, platform_role) VALUES (?, ?, ?, ?)", [
    crypto.randomBytes(13).toString("hex").slice(0, 26).toUpperCase(),
    email,
    name,
    platformRole,
  ])) as any;
  const token = crypto.randomBytes(32).toString("hex");
  await pool.query("INSERT INTO user_sessions (user_id, token_hash, expires_at) VALUES (?, ?, UTC_TIMESTAMP() + INTERVAL 1 DAY)", [r.insertId, sha(token)]);
  return { id: Number(r.insertId), email, name, token };
}

export async function signInAs(ctx: BrowserContext, u: { token: string }) {
  await ctx.addCookies([{ name: "gp_sid", value: u.token, domain: "localhost", path: "/", httpOnly: true, secure: false, sameSite: "Lax" }]);
}

/** A workspace with something on every page. */
export async function makeWorkspace(ownerId: number) {
  const q = async (sql: string, p: unknown[] = []) => Number(((await pool.query(sql, p))[0] as any).insertId);
  const id = () => crypto.randomBytes(13).toString("hex").toUpperCase();
  const tenant = await q("INSERT INTO tenants (public_id, name, slug, business_type, created_by) VALUES (?, 'Agencia Norte de Monterrey', ?, 'agency', ?)", [id(), `${prefix}${ownerId}`, ownerId]);
  await q("INSERT INTO tenant_members (tenant_id, user_id, role, all_brands) VALUES (?, ?, 'owner', 1)", [tenant, ownerId]);
  const brand = await q("INSERT INTO brands (tenant_id, name, industry, timezone, language, weekly_goal, kit) VALUES (?, 'Café Nube y Panadería Artesanal', 'food', 'America/Mexico_City', 'es', 3, ?)", [tenant, JSON.stringify({ colors: ["#0c8097", "#ff8a3d"], voice: "Warm", audience: "", avoid: "", logo_url: "" })]);
  const account = async (network: string, name: string, status: string) => q("INSERT INTO social_accounts (tenant_id, brand_id, network, external_id, name, username, status) VALUES (?, ?, ?, ?, ?, ?, ?)", [tenant, brand, network, `${network}-${id()}`, name, network === "instagram" ? "cafenube.panaderia.artesanal" : null, status]);
  const ig = await account("instagram", "Café Nube", "active");
  await account("facebook", "Café Nube Page", "reconnect_required");
  const post = async (caption: string, status: string, hours: number, target: string) => {
    const p = await q("INSERT INTO social_posts (tenant_id, brand_id, post_type, caption, status, scheduled_at, created_by) VALUES (?, ?, 'post', ?, ?, UTC_TIMESTAMP() + INTERVAL ? HOUR, ?)", [tenant, brand, caption, status, hours, ownerId]);
    const t = await q("INSERT INTO social_post_targets (post_id, account_id, status, published_at, last_error) VALUES (?, ?, ?, IF(? = 'published', UTC_TIMESTAMP() + INTERVAL ? HOUR, NULL), IF(? = 'failed', 'The image could not be downloaded', NULL))", [p, ig, target, target, hours, target]);
    return { p, t };
  };
  const { p: scheduled } = await post("Cold brew is back. Slow mornings, strong coffee, and a very long caption that keeps going so the layout has to wrap it properly.", "scheduled", 5, "pending");
  await post("Nuevo pan de muerto", "pending_approval", 30, "pending");
  await post("Weekend hours", "failed", -20, "failed");
  for (const h of [-30, -80, -150]) {
    const { t } = await post(`Published ${h}`, "published", h, "published");
    await q("INSERT INTO post_insights (target_id, reach, views, interactions) VALUES (?, ?, ?, ?)", [t, 900 + h, 1500 + h, 90]);
    await q("INSERT INTO inbox_comments (tenant_id, brand_id, target_id, external_id, author_name, message, commented_at) VALUES (?, ?, ?, 'c', 'Ana María de la Garza', 'Abren hoy por la tarde? Quiero llevar pan para toda la familia', UTC_TIMESTAMP())", [tenant, brand, t]);
  }
  await q("INSERT INTO media_assets (tenant_id, brand_id, kind, url, mime_type, filename, source, size_bytes) VALUES (?, ?, 'image', 'http://localhost:8080/logo-mark.svg', 'image/jpeg', 'a-very-long-file-name-from-a-phone-camera-20261222.jpg', 'upload', 120000)", [tenant, brand]);
  await q("INSERT INTO content_plans (tenant_id, brand_id, month, goal, items, created_by) VALUES (?, ?, '2027-01', 'More breakfast orders', ?, ?)", [tenant, brand, JSON.stringify([{ date: "2027-01-05", time: "10:00", post_type: "post", topic: "Opening the season", caption: "Bienvenido enero", visual_brief: "Pan on a wooden table" }]), ownerId]);
  const token = crypto.randomBytes(32).toString("hex");
  await q("INSERT INTO approval_links (tenant_id, brand_id, label, token_hash, expires_at, created_by) VALUES (?, ?, 'January', ?, UTC_TIMESTAMP() + INTERVAL 7 DAY, ?)", [tenant, brand, sha(token), ownerId]);
  return { tenant, brand, scheduled, reviewToken: token };
}

export async function cleanup() {
  await cleanupByPrefix(pool, prefix);
  await pool.end();
}
