/**
 * What only a real database can prove (TiDB): every query of every page, the wizard end to end, credit arithmetic,
 * the publisher's locks, tenant isolation. Network and email stay faked. Run: npm run test:integration
 */
import "dotenv/config";
import crypto from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { __test, createServer, sha256 } from "./index";
import { cleanupByPrefix, createIntegrationTestPool, fixturePrefix } from "./testDbCleanup";

const HAS_DB = Boolean(process.env.DB_HOST);
const prefix = fixturePrefix("flow");
const mail = (n: string) => `${prefix}${n}@example.com`;
const app = createServer();
const JPG = "https://x.public.blob.vercel-storage.com/brands/1/a.jpg";
const future = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString();
const sql = (d: string) => d.slice(0, 19).replace("T", " ");

describe.skipIf(!HAS_DB)("Gompilot on TiDB", () => {
  const pool = (HAS_DB ? createIntegrationTestPool() : null)!;
  const env = { ...process.env };
  const q = async (s: string, p: unknown[] = []) => (await pool.query(s, p))[0] as any[];
  let owner = "", admin = "", tenant = 0, brand = 0, other = 0;
  const call = (cookie: string, method: "get" | "post" | "put" | "patch" | "delete", url: string, body?: object, tenantId = tenant) => {
    const r = request(app)[method](url).set("Cookie", cookie).set("X-Tenant-Id", String(tenantId));
    return body ? r.send(body) : r;
  };
  const session = async (name: string, role: string | null = null) => {
    const [u] = (await pool.query("INSERT INTO users (public_id, email, full_name, platform_role) VALUES (?, ?, ?, ?)", [crypto.randomBytes(13).toString("hex").toUpperCase(), mail(name), name, role])) as any;
    const token = crypto.randomBytes(32).toString("hex");
    await pool.query("INSERT INTO user_sessions (user_id, token_hash, expires_at) VALUES (?, ?, UTC_TIMESTAMP() + INTERVAL 1 DAY)", [u.insertId, sha256(token)]);
    return `gp_sid=${token}`;
  };
  const wizard = (over = {}) => ({ business_type: "agency", workspace_name: "Integration Norte", brand_name: "Café Nube", industry: "food", timezone: "America/Mexico_City", language: "es", voice: "playful", audience: "", colors: ["#0c8097"], weekly_goal: 3, days: [1, 3], time: "10:00", require_approval: true, invites: [], ...over });

  beforeAll(async () => {
    __test.setDb(null);
    __test.clearSettingsCache();
    __test.setHttp((async () => { throw new Error("no network in tests"); }) as any);
    process.env.SOCIAL_ACTIVE_KEY_ID = "k1";
    process.env.SOCIAL_KEYS_JSON = JSON.stringify({ k1: crypto.randomBytes(32).toString("base64") });
    process.env.META_APP_ID = "app";
    process.env.META_APP_SECRET = "secret";
  });
  afterAll(async () => {
    process.env = env;
    __test.setHttp(null);
    await cleanupByPrefix(pool, prefix);
    await pool.end();
    await __test.closePool();
  });

  it("email code, wizard, workspace", async () => {
    __test.clearEmails();
    expect((await request(app).post("/api/auth/otp/request").send({ email: mail("owner"), elapsed: 5000 })).status).toBe(200);
    const code = __test.emailDryRuns.find((m) => m.to === mail("owner"))!.text.match(/\b\d{6}\b/)![0];
    expect((await request(app).post("/api/auth/otp/verify").send({ email: mail("owner"), code: code === "000000" ? "111111" : "000000" })).status).toBe(400);
    const ok = await request(app).post("/api/auth/otp/verify").send({ email: mail("owner"), code, full_name: "Olga" });
    expect(ok.status).toBe(200);
    owner = String(ok.headers["set-cookie"]).match(/gp_sid=[^;]+/)![0];
    // One use only.
    expect((await request(app).post("/api/auth/otp/verify").send({ email: mail("owner"), code })).status).toBe(400);

    expect((await call(owner, "put", "/api/wizard/draft", { step: "voice", data: { brand_name: "Café" } })).status).toBe(200);
    expect((await call(owner, "get", "/api/wizard/draft")).body.draft).toMatchObject({ step: "voice", data: { brand_name: "Café" } });
    const launch = await call(owner, "post", "/api/wizard/launch", wizard({ invites: [{ email: mail("client"), role: "client" }, { email: mail("ed"), role: "editor" }, { email: mail("ed2"), role: "editor" }] }));
    expect([launch.status, launch.body.invites_skipped]).toEqual([201, 1]); // Free has 2 seats; clients don't use one
    tenant = launch.body.tenant_id;
    brand = launch.body.brand_id;
    expect((await call(owner, "get", "/api/wizard/draft")).body.draft).toBeNull();
    const me = (await call(owner, "get", "/api/auth/me")).body.user;
    expect(me).toMatchObject({ active_tenant_id: tenant, memberships: [expect.objectContaining({ role: "owner" })] });
    admin = await session("admin", "owner");
  });

  it("composes, sends for approval, and the client approves by link", async () => {
    const seal = __test.sealToken("page-token");
    const [a] = (await pool.query("INSERT INTO social_accounts (tenant_id, brand_id, network, external_id, name, token_enc, token_key_id) VALUES (?, ?, 'facebook', ?, 'Café Page', ?, ?)", [tenant, brand, `pg-${Date.now()}`, seal.blob, seal.keyId])) as any;
    await pool.query("INSERT INTO media_assets (tenant_id, brand_id, kind, url, mime_type, filename, source, size_bytes) VALUES (?, ?, 'image', ?, 'image/jpeg', 'a.jpg', 'upload', 10)", [tenant, brand, JPG]);
    const body = { brand_id: brand, post_type: "post", caption: "100% café ☕ it's_here", media: [{ url: JPG }], account_ids: [a.insertId], scheduled_at: future(26), action: "schedule" };
    const made = await call(owner, "post", "/api/app/posts", body);
    expect([made.status, made.body.error]).toEqual([201, undefined]);
    const id = made.body.post.id;
    // Owners can approve their own work, so force the state the approval link works on.
    await pool.query("UPDATE social_posts SET status = 'pending_approval' WHERE id = ?", [id]);
    const link = await call(owner, "post", "/api/app/approval-links", { brand_id: brand, days: 3 });
    const path = `/api${new URL(link.body.url).pathname}`;
    const page = await request(app).get(path);
    expect(page.body).toMatchObject({ brand_name: "Café Nube", timezone: "America/Mexico_City", posts: [{ id, caption: body.caption }] });
    expect((await request(app).post(`${path}/posts/${id}`).send({ decision: "approved", name: "Ana", revision: 1 })).status).toBe(200);
    expect((await request(app).post(`${path}/posts/${id}`).send({ decision: "approved", name: "Ana", revision: 1 })).status).toBeGreaterThanOrEqual(400);
    const post = (await call(owner, "get", `/api/app/posts/${id}`)).body.post;
    expect(post).toMatchObject({ status: "scheduled", scheduled_at: expect.stringContaining(body.scheduled_at.slice(0, 16)) });

    // Special characters search literally.
    const found = async (s: string) => (await call(owner, "get", `/api/app/posts?q=${encodeURIComponent(s)}`)).body.pagination.total;
    expect([await found("100%"), await found("it's_here"), await found("100_"), await found("%%")]).toEqual([1, 1, 0, 0]);
  });

  it("publishes once, even with two workers", async () => {
    const [p] = await q("SELECT id FROM social_posts WHERE tenant_id = ?", [tenant]);
    await pool.query("UPDATE social_posts SET scheduled_at = UTC_TIMESTAMP() - INTERVAL 1 MINUTE WHERE id = ?", [p.id]);
    const sent: string[] = [];
    __test.setHttp((async (url: any, init: any) => {
      const u = new URL(String(url));
      if ((init?.method ?? "GET") === "POST") sent.push(u.pathname);
      return new Response(JSON.stringify({ id: "ph1", post_id: "pg_1", permalink_url: "https://facebook.com/pg_1" }));
    }) as any);
    await Promise.all([__test.runPublisher({ postId: p.id, budgetMs: 20_000 }), __test.runPublisher({ postId: p.id, budgetMs: 20_000 })]);
    expect(sent).toHaveLength(1);
    const [t] = await q("SELECT id, status, remote_id FROM social_post_targets WHERE post_id = ?", [p.id]);
    expect(t).toMatchObject({ status: "published", remote_id: "pg_1" });
    expect((await call(owner, "get", `/api/app/posts/${p.id}`)).body.post.status).toBe("published");
    // Numbers and a comment, so the next pages have something to add up.
    await pool.query("INSERT INTO account_insights_daily (account_id, day, followers) SELECT id, UTC_DATE() - INTERVAL 1 DAY, 40 FROM social_accounts WHERE tenant_id = ? UNION ALL SELECT id, UTC_DATE(), 50 FROM social_accounts WHERE tenant_id = ?", [tenant, tenant]);
    await pool.query("INSERT INTO post_insights (target_id, reach, views, interactions) VALUES (?, 120, 200, 12)", [t.id]);
    await pool.query("INSERT INTO inbox_comments (tenant_id, brand_id, target_id, external_id, author_name, message, commented_at) VALUES (?, ?, ?, 'c1', 'Ana', 'Abren hoy?', ?)", [tenant, brand, t.id, sql(future(-1))]);
  });

  it("dashboard, calendar, insights, inbox and billing add up", async () => {
    const get = async (p: string) => {
      const r = await call(owner, "get", `/api/app/${p}`);
      expect([p, r.status]).toEqual([p, 200]);
      return r.body;
    };
    expect(await get("dashboard")).toMatchObject({ kpis: { published_30d: 1, scheduled: 0, failed: 0, credits: 10 }, checklist: { brand: true, account: true, post: true, team: true } });
    expect((await get(`calendar?from=${encodeURIComponent(future(-24))}&to=${encodeURIComponent(future(24))}`)).items).toHaveLength(1);
    const ins = await get("insights");
    expect(ins.totals).toMatchObject({ reach: 120, views: 200, interactions: 12, posts: 1, followers: 50 });
    expect(ins.daily).toHaveLength(30);
    expect(ins.daily.reduce((s: number, d: any) => s + d.reach, 0)).toBe(120);
    expect((await get("inbox")).items[0]).toMatchObject({ message: "Abren hoy?", network: "facebook" });
    expect((await get("billing")).usage).toMatchObject({ brands: { used: 1, max: 1 }, accounts: { used: 1 } });
  });

  it("credits: monthly first, then extra, never below zero, refused together", async () => {
    await call(admin, "post", `/api/admin/tenants/${tenant}/credits`, { amount: 5 }).expect(200);
    const bal = async () => (await q("SELECT monthly_balance AS m, extra_balance AS e FROM tenant_credits WHERE tenant_id = ?", [tenant]))[0];
    expect(await bal()).toEqual({ m: 10, e: 5 });
    await __test.spendCredits(tenant, null, 12, "image", 0);
    expect(await bal()).toEqual({ m: 0, e: 3 });
    // Job id 0 on purpose: a made-up one could be somebody's real job. Three at once for the last three credits: exactly one wins.
    const r = await Promise.allSettled([1, 2, 3].map(() => __test.spendCredits(tenant, null, 3, "image", 0)));
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect(await bal()).toEqual({ m: 0, e: 0 });
  });

  it("another workspace sees and touches nothing", async () => {
    const stranger = await session("stranger");
    const l = await call(stranger, "post", "/api/wizard/launch", wizard({ brand_name: "Otra" }), 0);
    other = l.body.tenant_id;
    const [p] = await q("SELECT id FROM social_posts WHERE tenant_id = ?", [tenant]);
    expect((await call(stranger, "get", "/api/app/posts", undefined, tenant)).status).toBe(403);
    for (const path of ["posts", "media", "inbox", "approval-links"]) expect((await call(stranger, "get", `/api/app/${path}?brand=${brand}`, undefined, other)).body.items ?? []).toEqual([]);
    expect((await call(stranger, "get", `/api/app/posts/${p.id}`, undefined, other)).status).toBe(404);
    expect((await call(stranger, "patch", `/api/app/brands/${brand}`, { name: "Hacked" }, other)).status).toBe(404);
    expect((await call(stranger, "get", "/api/admin/tenants")).status).toBe(403);
  });

  it("the client joins with their brand only", async () => {
    const invites = await q("SELECT id, email, role FROM tenant_invites WHERE tenant_id = ? AND status = 'pending'", [tenant]);
    const inv = invites.find((i) => i.role === "client")!;
    const token = crypto.randomBytes(32).toString("hex");
    await pool.query("UPDATE tenant_invites SET token_hash = ? WHERE id = ?", [sha256(token), inv.id]);
    const client = await session("client");
    expect((await call(client, "post", `/api/invites/${token}/accept`, {}, 0)).status).toBe(200);
    expect((await call(client, "get", "/api/app/posts")).body.pagination.total).toBe(1);
    expect((await call(client, "post", "/api/app/posts", { brand_id: brand, post_type: "post", action: "draft" })).status).toBe(403);
    await pool.query("DELETE mb FROM member_brands mb JOIN tenant_members m ON m.id = mb.member_id WHERE m.tenant_id = ? AND m.role = 'client'", [tenant]);
    expect((await call(client, "get", "/api/app/posts")).body.pagination.total).toBe(0);
  });

  it("Command Center: overview, detail, edits, audit trail", async () => {
    const o = await call(admin, "get", "/api/admin/overview");
    expect(o.status).toBe(200);
    expect(o.body.kpis.tenants).toBeGreaterThanOrEqual(2);
    expect(o.body.kpis.published_7d).toBeGreaterThanOrEqual(1);
    expect((await call(admin, "get", `/api/admin/tenants?q=${encodeURIComponent(mail("owner"))}`)).body.items).toEqual([expect.objectContaining({ id: tenant, member_count: 2, brand_count: 1, account_count: 1, post_count: 1 })]);
    expect((await call(admin, "get", `/api/admin/tenants/${tenant}`)).body.members).toHaveLength(2);
    await call(admin, "patch", `/api/admin/tenants/${other}`, { plan_key: "enterprise", max_brands: 40 }).expect(200);
    expect((await q("SELECT plan_key, max_brands FROM tenants WHERE id = ?", [other]))[0]).toEqual({ plan_key: "enterprise", max_brands: 40 });
    await call(admin, "patch", `/api/admin/tenants/${other}`, { status: "suspended" }).expect(200);
    expect((await q("SELECT COUNT(*) AS c FROM audit_log WHERE tenant_id = ? AND action LIKE 'admin.%'", [other]))[0].c).toBeGreaterThanOrEqual(2);
  });

  it("deleting a workspace leaves nothing behind", async () => {
    await cleanupByPrefix(pool, prefix);
    for (const t of ["brands", "tenant_members", "social_posts", "social_accounts", "media_assets", "approval_links", "tenant_credits", "credit_ledger", "inbox_comments", "tenant_invites"]) expect([t, Number((await q(`SELECT COUNT(*) AS c FROM ${t} WHERE tenant_id IN (?, ?)`, [tenant, other]))[0].c)]).toEqual([t, 0]);
  });
});
