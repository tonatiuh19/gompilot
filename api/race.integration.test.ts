/**
 * What only shows up with parallel requests on the real database: limits, versions, credits and the account
 * disconnect/reconnect statements. Network and email stay faked. Run: npm run test:integration
 */
import "dotenv/config";
import crypto from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { __test, createServer, sha256 } from "./index";
import { cleanupByPrefix, createIntegrationTestPool, fixturePrefix } from "./testDbCleanup";

const HAS_DB = Boolean(process.env.DB_HOST);
const prefix = fixturePrefix("race");
const mail = (n: string) => `${prefix}${n}@example.com`;
const app = createServer();
const JPG = "https://x.public.blob.vercel-storage.com/brands/1/race.jpg";
const PAGE = `${Date.now()}`;

describe.skipIf(!HAS_DB)("parallel requests on TiDB", () => {
  const pool = (HAS_DB ? createIntegrationTestPool() : null)!;
  const env = { ...process.env };
  const q = async (s: string, p: unknown[] = []) => (await pool.query(s, p))[0] as any[];
  let owner = "", tenant = 0, brand = 0, account = 0, userId = 0;
  const call = (cookie: string, method: "get" | "post" | "put" | "patch" | "delete", url: string, body?: object) => {
    const r = request(app)[method](url).set("Cookie", cookie).set("X-Tenant-Id", String(tenant));
    return body ? r.send(body) : r;
  };
  const session = async (name: string) => {
    const [u] = (await pool.query("INSERT INTO users (public_id, email, full_name) VALUES (?, ?, ?)", [crypto.randomBytes(13).toString("hex").toUpperCase(), mail(name), name])) as any;
    const token = crypto.randomBytes(32).toString("hex");
    await pool.query("INSERT INTO user_sessions (user_id, token_hash, expires_at) VALUES (?, ?, UTC_TIMESTAMP() + INTERVAL 1 DAY)", [u.insertId, sha256(token)]);
    userId ||= u.insertId;
    return `gp_sid=${token}`;
  };
  const statuses = (rs: Array<{ status: number }>) => rs.map((r) => r.status).sort();
  // Middle of a month that is always ahead.
  const slot = (months: number, day = 15) => new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() + months, day, 12)).toISOString();
  const write = (over = {}) => ({ brand_id: brand, post_type: "post", caption: "Hola", media: [{ url: JPG }], account_ids: [account], scheduled_at: slot(1), action: "schedule", ...over });

  beforeAll(async () => {
    __test.setDb(null);
    __test.clearSettingsCache();
    process.env.SOCIAL_ACTIVE_KEY_ID = "k1";
    process.env.SOCIAL_KEYS_JSON = JSON.stringify({ k1: crypto.randomBytes(32).toString("base64") });
    process.env.META_APP_ID = "app";
    process.env.META_APP_SECRET = "secret";
    process.env.FAL_KEY = "k";
    delete process.env.BLOB_READ_WRITE_TOKEN;
    __test.setHttp((async (u: any) => {
      const url = String(u);
      const body = /oauth\/access_token/.test(url) ? { access_token: "u" } : /me\/accounts/.test(url) ? { data: [{ id: PAGE, name: "Página", access_token: "PAGE" }] } : /queue\.fal\.run/.test(url) ? { status: "COMPLETED", error: "x" } : {};
      return new Response(JSON.stringify(body));
    }) as any);
    owner = await session("owner");
    const r = await call(owner, "post", "/api/wizard/launch", { business_type: "agency", workspace_name: "Race", brand_name: "Uno", industry: "", timezone: "America/Mexico_City", language: "es", voice: "", audience: "", colors: [], weekly_goal: 3, days: [1], time: "10:00", require_approval: false, invites: [] });
    expect(r.status).toBe(201);
    [tenant, brand] = [r.body.tenant_id, r.body.brand_id];
    await pool.query("INSERT INTO media_assets (tenant_id, brand_id, kind, url, mime_type, filename, source, size_bytes) VALUES (?, ?, 'image', ?, 'image/jpeg', 'a.jpg', 'upload', 10)", [tenant, brand, JPG]);
  });
  afterAll(async () => {
    process.env = env;
    __test.setHttp(null);
    await cleanupByPrefix(pool, prefix);
    await pool.end();
    await __test.closePool();
  });
  const connect = async () => {
    const url = new URL((await call(owner, "get", `/api/app/brands/${brand}/meta/connect-url`)).body.url);
    const back = await call(owner, "get", `/api/social/meta/callback?code=x&state=${encodeURIComponent(url.searchParams.get("state")!)}`);
    const id = back.headers.location.match(/connection=(\w+)/)![1];
    return call(owner, "post", `/api/app/meta/connections/${id}`, { keys: [`facebook:${PAGE}`] });
  };

  it("eight brands at once with room for two: exactly two, and nothing hangs", async () => {
    await pool.query("UPDATE tenants SET max_brands = 3 WHERE id = ?", [tenant]);
    const rs = await Promise.all(Array.from({ length: 8 }, (_, i) => call(owner, "post", "/api/app/brands", { name: `B${i}`, timezone: "UTC" })));
    expect(statuses(rs)).toEqual([201, 201, 402, 402, 402, 402, 402, 402]);
    expect(Number((await q("SELECT COUNT(*) AS c FROM brands WHERE tenant_id = ?", [tenant]))[0].c)).toBe(3);
  });

  it("connects through Meta's callback", async () => {
    const r = await connect();
    expect([r.status, r.body.connected]).toEqual([200, 1]);
    account = Number((await q("SELECT id FROM social_accounts WHERE tenant_id = ?", [tenant]))[0].id);
  });

  it("the last post of a month goes to one of three; the next month is still free", async () => {
    await pool.query(`INSERT INTO social_posts (tenant_id, brand_id, post_type, caption, status, scheduled_at) VALUES ${Array(14).fill("(?, ?, 'post', 'x', 'scheduled', ?)").join(",")}`, Array(14).fill([tenant, brand, slot(1).slice(0, 19).replace("T", " ")]).flat());
    const rs = await Promise.all([1, 2, 3].map(() => call(owner, "post", "/api/app/posts", write())));
    expect(statuses(rs)).toEqual([201, 402, 402]);
    const id = rs.find((r) => r.status === 201)!.body.post.id;
    expect((await call(owner, "post", "/api/app/posts", write({ scheduled_at: slot(2) }))).status).toBe(201);
    // Editing or moving inside the full month takes no new slot.
    expect((await call(owner, "put", `/api/app/posts/${id}`, write({ caption: "Editada" }))).status).toBe(200);
    expect((await call(owner, "patch", `/api/app/posts/${id}/schedule`, { scheduled_at: slot(1, 16) })).status).toBe(200);
    await pool.query("DELETE FROM social_posts WHERE tenant_id = ? AND caption = 'x'", [tenant]);
  });

  it("two people save the same version: one wins, the other is told", async () => {
    const [p] = await q("SELECT id, revision FROM social_posts WHERE tenant_id = ? ORDER BY id LIMIT 1", [tenant]);
    const rs = await Promise.all(["A", "B"].map((caption) => call(owner, "put", `/api/app/posts/${p.id}`, write({ caption, revision: Number(p.revision) }))));
    expect(statuses(rs)).toEqual([200, 409]);
    expect(rs.find((r) => r.status === 409)!.body.error).toBe("errors.postChanged");
    const d = { brand_id: brand, name: "D", format: "square", doc: { format: "square", background: "#fff", layers: [] } };
    const { id } = (await call(owner, "post", "/api/app/designs", d)).body;
    expect(statuses(await Promise.all([1, 2].map(() => call(owner, "put", `/api/app/designs/${id}`, { ...d, revision: 1 }))))).toEqual([200, 409]);
  });

  it("disconnecting turns posts with nowhere to go into drafts; reconnecting restores them", async () => {
    const r = await call(owner, "delete", `/api/app/accounts/${account}`);
    expect(r.body).toEqual({ ok: true, posts_to_draft: 2 });
    const state = () => q("SELECT DISTINCT p.status AS post, t.status AS target FROM social_posts p JOIN social_post_targets t ON t.post_id = p.id WHERE p.tenant_id = ?", [tenant]);
    expect(await state()).toEqual([{ post: "draft", target: "canceled" }]);
    expect((await connect()).body.connected).toBe(1);
    expect(await state()).toEqual([{ post: "draft", target: "pending" }]);
  });

  it("a refund returns monthly to monthly and extra to extra, once", async () => {
    await pool.query("UPDATE tenant_credits SET monthly_balance = 4, extra_balance = 10 WHERE tenant_id = ?", [tenant]);
    const [j] = (await pool.query("INSERT INTO ai_jobs (tenant_id, brand_id, user_id, kind, prompt, credits, provider, status, status_url, response_url) VALUES (?, ?, ?, 'image', 'x', 6, 'fal', 'running', 'https://queue.fal.run/s', 'https://queue.fal.run/r')", [tenant, brand, userId])) as any;
    const bal = async () => (await q("SELECT monthly_balance AS m, extra_balance AS e FROM tenant_credits WHERE tenant_id = ?", [tenant]))[0];
    await __test.spendCredits(tenant, null, 6, "image", j.insertId);
    expect(await bal()).toEqual({ m: 0, e: 8 });
    await Promise.all([1, 2, 3].map(() => __test.advanceJob(j.insertId)));
    expect(await bal()).toEqual({ m: 4, e: 10 });
  });

  it("someone removed and invited again gets only the new brand", async () => {
    const [b2] = await q("SELECT id FROM brands WHERE tenant_id = ? AND id <> ? LIMIT 1", [tenant, brand]);
    const guest = await session("guest");
    const join = async (ids: number[]) => {
      expect((await call(owner, "post", "/api/app/invites", { email: mail("guest"), role: "client", brand_ids: ids })).status).toBe(201);
      const token = crypto.randomBytes(32).toString("hex");
      await pool.query("UPDATE tenant_invites SET token_hash = ? WHERE tenant_id = ? AND email = ? AND status = 'pending'", [sha256(token), tenant, mail("guest")]);
      expect((await call(guest, "post", `/api/invites/${token}/accept`, {})).status).toBe(200);
    };
    const brands = async () => (await call(guest, "get", "/api/app/brands")).body.items.map((x: any) => x.id);
    await join([brand]);
    expect(await brands()).toEqual([brand]);
    const [m] = await q("SELECT m.id FROM tenant_members m JOIN users u ON u.id = m.user_id WHERE m.tenant_id = ? AND u.email = ?", [tenant, mail("guest")]);
    expect((await call(owner, "patch", `/api/app/members/${m.id}`, { remove: true })).status).toBe(200);
    expect((await call(guest, "get", "/api/app/brands")).status).toBe(403);
    await join([Number(b2.id)]);
    expect(await brands()).toEqual([Number(b2.id)]);
  });
});
