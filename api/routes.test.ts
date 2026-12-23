/** Route behaviour against the fake DB: what is written, what is refused, and what never happens. */
import crypto from "node:crypto";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { __test, createServer, sha256 } from "./index";
import { installFakeDb, sessionCookie, signIn, withPlan, type FakeDb } from "./testFakeDb";

const app = createServer();
let db: FakeDb;
const T = 7;
const TOKEN = "a".repeat(64);
const sqlNow = (h = 0) => new Date(Date.now() + h * 3_600_000).toISOString().slice(0, 19).replace("T", " ");
const future = (h = 24) => new Date(Date.now() + h * 3_600_000).toISOString();
const req = (method: "get" | "post" | "put" | "patch" | "delete", url: string, body?: object) => {
  const r = request(app)[method](url).set("Cookie", sessionCookie);
  return body ? r.send(body) : r;
};
const brand = (over = {}) => ({ id: 3, tenant_id: T, name: "Café", industry: "food", timezone: "America/Mexico_City", language: "es", require_approval: 1, status: "active", weekly_goal: 3, kit: null, ...over });
const postRow = (over = {}) => ({ id: 40, brand_id: 3, post_type: "post", caption: "Hi", link_url: null, status: "draft", scheduled_at: null, created_at: "2026-12-01 00:00:00", brand_name: "Café", brand_timezone: "UTC", created_by_name: "Me", ...over });
const JPG = "https://x.public.blob.vercel-storage.com/brands/3/a.jpg";
const ENV = { ...process.env };

beforeEach(() => {
  db = installFakeDb();
  db.on(/FROM brands b WHERE b.id = \?/, [brand()]);
});
afterEach(() => {
  process.env = { ...ENV };
  vi.useRealTimers();
});
const as = (role: any, brands?: number[]) => (signIn(db, {}, [{ tenant_id: T, role, brands }]), withPlan(db));

describe("every list answers with an empty database", () => {
  it.each(["dashboard", "status", "brands", "accounts", "media", "posts", "approval-links", "designs", "ai/status", "ai/jobs", "plans", "insights", "inbox", "members", "invites", "tokens", "notifications", "billing", "billing/credits"])("GET /api/app/%s", async (p) => {
    as("owner");
    const r = await req("get", `/api/app/${p}`);
    expect([r.status, r.body.ok]).toEqual([200, true]);
    // Every workspace query carries the workspace id.
    for (const c of db.calls.filter((x) => /FROM (social_posts|brands|social_accounts|media_assets|ai_jobs|content_plans|inbox_comments|studio_designs|approval_links|credit_ledger|api_tokens)/.test(x.sql) && !/FROM plans/.test(x.sql))) expect(c.params).toContain(T);
  });
  it.each(["overview", "tenants", "users", "waitlist", "publishing", "ai-usage", "payments", "plans", "audit", "emails", "email-previews", "settings"])("GET /api/admin/%s", async (p) => {
    signIn(db, { platform_role: "owner" });
    expect((await req("get", `/api/admin/${p}`)).status).toBe(200);
  });
  it("calendar needs a sane range", async () => {
    as("viewer");
    expect((await req("get", `/api/app/calendar?from=2026-12-01T00:00:00Z&to=2027-01-01T00:00:00Z`)).status).toBe(200);
    expect((await req("get", `/api/app/calendar?from=2026-01-01T00:00:00Z&to=2027-01-01T00:00:00Z`)).status).toBe(400);
  });
});

describe("sign-in", () => {
  const ask = (email = "new@example.com") => request(app).post("/api/auth/otp/request").send({ email, elapsed: 5000 });
  it("emails a code and stores only its hash", async () => {
    expect((await ask()).body).toEqual({ ok: true, sent: true });
    const code = __test.emailDryRuns[0].text.match(/\b\d{6}\b/)![0];
    expect(db.find(/INSERT INTO otp_codes/)!.params).toContain(sha256(code));
    expect(JSON.stringify(db.calls)).not.toContain(`"${code}"`);
  });
  it("in waitlist mode answers the same but sends nothing to strangers", async () => {
    db.on(/FROM system_settings/, (p) => (p[0] === "signup_mode" ? [{ setting_value: "waitlist" }] : []));
    expect((await ask()).body).toEqual({ ok: true, sent: true });
    expect(__test.emailDryRuns).toHaveLength(0);
    db.on(/FROM waitlist WHERE email/, [{ ok: 1 }]);
    await ask();
    expect(__test.emailDryRuns).toHaveLength(1);
  });
  it("ignores bots", async () => {
    await request(app).post("/api/auth/otp/request").send({ email: "b@example.com", elapsed: 5000, website: "x" });
    expect(db.find(/INSERT INTO otp_codes/)).toBeUndefined();
  });
  it("signs in with the right code, once", async () => {
    db.on(/SELECT id, code_hash, attempts FROM otp_codes/, [{ id: 1, code_hash: sha256("123456"), attempts: 0 }]);
    db.on(/SELECT id, status FROM users WHERE email/, [{ id: 5, status: "active" }]);
    const verify = (code: string) => request(app).post("/api/auth/otp/verify").send({ email: "me@example.com", code });
    const bad = await verify("000000");
    expect([bad.status, bad.body.attempts_left]).toEqual([400, 4]);
    const ok = await verify("123456");
    expect(ok.headers["set-cookie"][0]).toMatch(/^gp_sid=.+HttpOnly; SameSite=Lax/);
    db.once(/SET consumed_at/, { affectedRows: 0, insertId: 0 });
    expect((await verify("123456")).status).toBe(400);
  });
  it("joins the waitlist", async () => {
    expect((await request(app).post("/api/waitlist").send({ email: "w@example.com", elapsed: 4000 })).status).toBe(201);
    expect(db.find(/INSERT INTO waitlist/)).toBeTruthy();
  });
});

describe("wizard", () => {
  const data = { business_type: "agency", workspace_name: "Norte", brand_name: "Café", industry: "", timezone: "UTC", language: "en", voice: "", audience: "", colors: ["#112233"], weekly_goal: 3, days: [1], time: "10:00", require_approval: true, invites: [{ email: "a@example.com", role: "editor" }, { email: "b@example.com", role: "editor" }, { email: "c@example.com", role: "client" }] };
  it("creates workspace, owner, brand and the invites the free plan allows", async () => {
    signIn(db);
    withPlan(db);
    const r = await req("post", "/api/wizard/launch", data);
    expect(r.status).toBe(201);
    expect(r.body.invites_skipped).toBe(1); // 2 seats: the owner and one editor; the client is free
    expect(db.find(/INSERT INTO tenant_members .*'owner'/)).toBeTruthy();
    expect(__test.emailDryRuns.map((m) => m.to)).toEqual(["a@example.com", "c@example.com"]);
  });
  it("rejects a bad timezone and too many workspaces", async () => {
    signIn(db);
    expect((await req("post", "/api/wizard/launch", { ...data, timezone: "Mars/Base" })).status).toBe(400);
    db.on(/COUNT\(\*\) AS c FROM tenants WHERE created_by/, [{ c: 5 }]);
    expect((await req("post", "/api/wizard/launch", data)).status).toBe(409);
  });
  it("saves and reads the draft", async () => {
    signIn(db);
    expect((await req("put", "/api/wizard/draft", { step: "brand", data: { brand_name: "x" } })).status).toBe(200);
    db.on(/FROM wizard_drafts/, [{ step: "brand", data: '{"brand_name":"x"}' }]);
    expect((await req("get", "/api/wizard/draft")).body.draft).toEqual({ step: "brand", data: { brand_name: "x" } });
  });
  const invite = { id: 9, tenant_id: T, tenant_name: "Norte", role: "client", email: "me@example.com", all_brands: 0, brand_ids: "[3]", status: "pending", expires_at: "2099-01-01 00:00:00", inviter: "Olga" };
  it("accepts an invitation only with the invited email", async () => {
    signIn(db);
    db.once(/FROM tenant_invites i JOIN/, [{ ...invite, email: "other@example.com" }]);
    expect((await req("post", `/api/invites/${TOKEN}/accept`)).body.error).toBe("errors.inviteOtherEmail");
    db.on(/FROM tenant_invites i JOIN/, [invite]);
    expect((await req("get", `/api/invites/${TOKEN}`)).body.invite.tenant_name).toBe("Norte");
    expect((await req("post", `/api/invites/${TOKEN}/accept`)).status).toBe(200);
    expect(db.find(/INSERT IGNORE INTO member_brands/)!.params.slice(1)).toEqual([3, T]);
  });
});

describe("brands and team", () => {
  it("enforces the brand limit", async () => {
    as("owner");
    db.on(/COUNT\(\*\) AS c FROM brands/, [{ c: 15 }]);
    const r = await req("post", "/api/app/brands", { name: "New", timezone: "UTC" });
    expect([r.status, r.body]).toEqual([402, { error: "errors.limit.brands", used: 15, max: 15 }]);
    expect(db.find(/INSERT INTO brands/)).toBeUndefined();
  });
  it("creates, and archiving stops scheduled posts", async () => {
    as("admin");
    expect((await req("post", "/api/app/brands", { name: "New", timezone: "UTC" })).status).toBe(201);
    expect((await req("patch", "/api/app/brands/3", { status: "archived", kit: { voice: "warm" } })).status).toBe(200);
    expect(db.find(/UPDATE social_posts SET status = 'draft' WHERE brand_id/)).toBeTruthy();
  });
  it("limits restricted members to their brands", async () => {
    as("editor", [3]);
    await req("get", "/api/app/posts");
    expect(db.find(/SELECT p\.id.* FROM social_posts p/)!.params).toEqual([T, [3]]);
  });
  it("a client with no brands sees nothing, and never drafts", async () => {
    as("client");
    await req("get", "/api/app/posts");
    const c = db.find(/SELECT p\.id.* FROM social_posts p/)!;
    expect(c.params).toEqual([T, [0]]);
    expect(c.sql).toContain("p.status <> 'draft'");
  });
  it("invites within seats; clients need a brand and no seat", async () => {
    as("admin");
    db.on(/AS c$/, [{ c: 20 }]);
    expect((await req("post", "/api/app/invites", { email: "x@example.com", role: "editor" })).body.error).toBe("errors.limit.seats");
    expect((await req("post", "/api/app/invites", { email: "x@example.com", role: "client" })).body.error).toBe("validation.brandsRequired");
    db.on(/SELECT id FROM brands WHERE tenant_id = \? AND id IN/, [{ id: 3 }]);
    expect((await req("post", "/api/app/invites", { email: "x@example.com", role: "client", brand_ids: [3] })).status).toBe(201);
    expect(__test.emailDryRuns).toHaveLength(1);
  });
  it("protects the last owner, yourself, and owners from admins", async () => {
    as("owner");
    db.on(/SELECT user_id, role, all_brands FROM tenant_members/, (p) => [{ user_id: p[0] === 1 ? 1 : 2, role: "owner", all_brands: 1 }]);
    db.on(/role = 'owner' AND status = 'active' FOR UPDATE/, [{ id: 2 }]);
    expect((await req("patch", "/api/app/members/1", { role: "editor" })).body.error).toBe("errors.cannotChangeSelf");
    expect((await req("patch", "/api/app/members/2", { remove: true })).body.error).toBe("errors.lastOwner");
    db.once(/FROM user_sessions/, [{ session_id: 1, id: 9, active_tenant_id: T }]);
    db.once(/FROM tenant_members m JOIN tenants/, [{ member_id: 1, tenant_id: T, tenant_status: "active", role: "admin", all_brands: 1, plan_key: "agency", subscription_status: "active" }]);
    expect((await req("patch", "/api/app/members/2", { role: "viewer" })).status).toBe(403);
  });
  it("shows an API token once and stores its hash", async () => {
    as("owner");
    const r = await req("post", "/api/app/tokens", { name: "Claude" });
    expect(r.body.token).toMatch(/^gp_[\w-]{40}$/);
    expect(db.find(/INSERT INTO api_tokens/)!.params).toContain(sha256(r.body.token));
    db.on(/UPDATE api_tokens SET revoked_at/, { affectedRows: 0, insertId: 0 });
    expect((await req("delete", "/api/app/tokens/4")).status).toBe(404);
  });
});

describe("posts", () => {
  const body = (over = {}) => ({ brand_id: 3, post_type: "post", caption: "Hi", media: [{ url: JPG }], account_ids: [11], scheduled_at: future(), action: "schedule", ...over });
  beforeEach(() => {
    db.on(/SELECT id, network, status FROM social_accounts/, [{ id: 11, network: "instagram", status: "active" }]);
    db.on(/SELECT url, kind, mime_type FROM media_assets/, [{ url: JPG, kind: "image", mime_type: "image/jpeg" }]);
  });
  const saved = () => db.find(/INSERT INTO social_posts/)!.params[3];
  it("an editor's post waits for approval and tells the approvers", async () => {
    as("editor");
    db.on(/FROM tenant_members m JOIN users u ON u.id = m.user_id WHERE m.tenant_id/, [{ user_id: 1, email: "me@example.com" }, { user_id: 2, email: "boss@example.com" }]);
    expect((await req("post", "/api/app/posts", body())).status).toBe(201);
    expect(saved()).toBe("pending_approval");
    expect(__test.emailDryRuns.map((m) => m.to)).toEqual(["boss@example.com"]);
  });
  it("an owner's post is scheduled directly", async () => {
    as("owner");
    await req("post", "/api/app/posts", body());
    expect(saved()).toBe("scheduled");
  });
  it("a draft can be incomplete", async () => {
    as("editor");
    expect((await req("post", "/api/app/posts", { brand_id: 3, post_type: "reel", caption: "", action: "draft" })).status).toBe(201);
  });
  it.each([
    ["foreign accounts", { account_ids: [11, 99] }, "validation.post.account"],
    ["files outside the library", { media: [{ url: "https://evil.example/a.jpg" }] }, "validation.post.mediaUnknown"],
    ["a past time", { scheduled_at: "2020-01-01T00:00:00Z" }, "validation.post.past"],
    ["what Meta would refuse", { media: [] }, "validation.post.igImage"],
  ])("refuses %s", async (_n, over, error) => {
    as("owner");
    const r = await req("post", "/api/app/posts", body(over));
    expect([r.status, r.body.error]).toEqual([400, error]);
    expect(db.find(/INSERT INTO social_posts/)).toBeUndefined();
  });
  it("loses cleanly when the worker takes the post during an edit", async () => {
    as("owner");
    db.on(/FROM social_posts p JOIN brands/, [postRow({ status: "scheduled" })]);
    db.on(/UPDATE social_posts SET post_type/, { affectedRows: 0, insertId: 0 });
    const r = await req("put", "/api/app/posts/40", body());
    expect([r.status, r.body.error]).toEqual([409, "errors.postLocked"]);
    expect(db.find(/DELETE FROM social_post_targets/)).toBeUndefined();
  });
  it("drag changes only the time; published posts can't move or be deleted", async () => {
    as("editor");
    db.on(/FROM social_posts p JOIN brands/, [postRow({ status: "scheduled" })]);
    expect((await req("patch", "/api/app/posts/40/schedule", { scheduled_at: future(48) })).status).toBe(200);
    db.on(/UPDATE social_posts SET scheduled_at|DELETE FROM social_posts/, { affectedRows: 0, insertId: 0 });
    expect(db.find(/UPDATE social_posts SET scheduled_at/)!.sql).not.toContain("status =");
    expect((await req("patch", "/api/app/posts/40/schedule", { scheduled_at: future(48) })).status).toBe(409);
    expect((await req("delete", "/api/app/posts/40")).status).toBe(409);
  });
  it("duplicates as a draft", async () => {
    as("editor");
    db.on(/FROM social_posts p JOIN brands/, [postRow({ status: "published" })]);
    expect((await req("post", "/api/app/posts/40/duplicate")).status).toBe(201);
  });
});

describe("approvals", () => {
  beforeEach(() => db.on(/FROM social_posts p JOIN brands b ON b.id = p.brand_id LEFT JOIN/, [postRow({ status: "pending_approval" })]));
  it("a client approves; changes need a comment; second decisions lose", async () => {
    as("client", [3]);
    expect((await req("post", "/api/app/posts/40/review", { decision: "changes_requested", revision: 1 })).body.error).toBe("validation.commentRequired");
    expect((await req("post", "/api/app/posts/40/review", { decision: "approved", revision: 1 })).status).toBe(200);
    db.once(/UPDATE social_posts SET status = 'scheduled'/, { affectedRows: 0, insertId: 0 });
    const again = await req("post", "/api/app/posts/40/review", { decision: "approved", revision: 1 });
    expect([again.status, again.body.error]).toEqual([409, "errors.notPending"]);
  });
  const link = { id: 5, tenant_id: T, brand_id: 3, brand_name: "Café", label: "Jan", timezone: "UTC", brand_status: "active", tenant_status: "active", tenant_name: "N", revoked_at: null, post_ids: null, expires_at: "2099-01-01 00:00:00" };
  it.each(["editor", "client"])("%s can't hand out approval links", async (role) => {
    as(role, [3]);
    expect((await req("post", "/api/app/approval-links", { brand_id: 3, days: 7 })).status).toBe(403);
  });
  it("creates a link, showing the token once", async () => {
    as("admin");
    const r = await req("post", "/api/app/approval-links", { brand_id: 3, days: 7 });
    const token = r.body.url.split("/review/")[1];
    expect(db.find(/INSERT INTO approval_links/)!.params).toContain(sha256(token));
  });
  it("works without an account", async () => {
    db.on(/FROM approval_links l/, [link]);
    const r = await request(app).get(`/api/review/${TOKEN}`);
    expect(r.body.posts).toHaveLength(1);
    expect(JSON.stringify(r.body)).not.toContain("tenant_id");
    expect((await request(app).post(`/api/review/${TOKEN}/posts/40`).send({ decision: "approved", name: "Ana", revision: 1 })).status).toBe(200);
    expect(db.find(/INSERT INTO post_reviews/)!.params).toEqual([40, "approved", null, 5, "Ana", null]);
    expect((await request(app).post(`/api/review/${TOKEN}/posts/41`).send({ decision: "approved", name: "Ana", revision: 1 })).status).toBe(404);
  });
  it.each([
    ["revoked", { revoked_at: "2026-01-01 00:00:00" }, 404],
    ["expired", { expires_at: "2020-01-01 00:00:00" }, 410],
    ["of a suspended workspace", { tenant_status: "suspended" }, 404],
  ])("a link that is %s stops working", async (_n, over, status) => {
    db.on(/FROM approval_links l/, [{ ...link, ...over }]);
    expect((await request(app).get(`/api/review/${TOKEN}`)).status).toBe(status);
  });
});

describe("Meta", () => {
  beforeEach(() => {
    process.env.META_APP_ID = "app";
    process.env.META_APP_SECRET = "secret";
    process.env.SOCIAL_ACTIVE_KEY_ID = "k1";
    process.env.SOCIAL_KEYS_JSON = JSON.stringify({ k1: crypto.randomBytes(32).toString("base64") });
  });
  type Reply = object | { __status: number; error?: object } | "timeout";
  const graph = (routes: Array<[RegExp, Reply]>) => {
    const calls: string[] = [];
    __test.setHttp((async (url: any, init: any) => {
      const u = new URL(String(url));
      const p = `${init?.method ?? "GET"} ${u.pathname.replace(/^\/v\d+\.\d+/, "")}`;
      calls.push(p);
      const hit = routes.find(([re]) => re.test(p))?.[1];
      if (hit === "timeout") throw new Error("timeout");
      const { __status = 200, ...body } = (hit ?? {}) as any;
      return new Response(JSON.stringify(body), { status: __status });
    }) as any);
    return calls;
  };
  const target = (over = {}) => {
    const s = __test.sealToken("page-token");
    return { target_id: 70, post_id: 40, account_id: 11, container_id: null, container_at: null, attempts: 0, post_type: "post", scheduled_at: "2099-01-01 00:00:00", caption: "Hi", link_url: null, network: "instagram", external_id: "ig1", token_enc: s.blob, token_key_id: s.keyId, account_status: "active", ...over };
  };
  const due = (t: any) => {
    db.once(/AS target_id, t.post_id, t.account_id/, [t]);
    db.on(/SELECT kind, url, mime_type FROM social_post_media/, [{ kind: "image", url: JPG }]);
    db.on(/SELECT container_id, attempts, container_at FROM social_post_targets/, [{ container_id: t.container_id, attempts: t.attempts, container_at: t.container_at }]);
  };
  const run = () => __test.runPublisher({ budgetMs: 1000 });
  const ended = () => db.findAll(/UPDATE social_post_targets SET (status = 'published'|attempts)/).at(-1)!;

  it("publishes to Instagram: container, status, publish, permalink", async () => {
    const calls = graph([[/POST \/ig1\/media$/, { id: "c1" }], [/GET \/c1/, { status_code: "FINISHED" }], [/POST \/ig1\/media_publish/, { id: "m1" }], [/GET \/m1/, { permalink: "https://ig/p" }]]);
    due(target());
    expect(await run()).toEqual({ advanced: 1 });
    expect(ended().params).toEqual(["m1", "https://ig/p", 70]);
    expect(calls).toContain("POST /ig1/media_publish");
  });
  it("waits while Instagram processes a video", async () => {
    const calls = graph([[/GET \/c9/, { status_code: "IN_PROGRESS" }]]);
    due(target({ container_id: "c9", container_at: sqlNow() }));
    await run();
    expect(db.find(/status = 'processing', container_id/)!.params).toEqual(["c9", 30, 70]);
    expect(calls).toEqual(["GET /c9"]);
  });
  it("doesn't publish twice when Instagram already did", async () => {
    const calls = graph([[/GET \/c9/, { status_code: "PUBLISHED" }]]);
    due(target({ container_id: "c9", container_at: sqlNow() }));
    await run();
    expect(ended().sql).toContain("'published'");
    expect(calls).toEqual(["GET /c9"]);
  });
  it("a Facebook post that times out fails for review instead of posting again", async () => {
    graph([[/POST \/pg\/photos/, "timeout"]]);
    due(target({ network: "facebook", external_id: "pg" }));
    await run();
    expect(ended().params.slice(1, 3)).toEqual([expect.stringContaining("may already be live"), 1]);
  });
  it("a worker that died mid-send doesn't send again", async () => {
    const calls = graph([]);
    due(target({ network: "facebook", external_id: "pg", container_id: "sending" }));
    await run();
    expect(calls).toEqual([]);
    expect(ended().params[2]).toBe(1);
  });
  it("retries rate limits with backoff", async () => {
    graph([[/POST \/pg\/photos/, { __status: 400, error: { code: 4, message: "slow" } }]]);
    due(target({ network: "facebook", external_id: "pg", attempts: 1 }));
    await run();
    expect(ended().params).toEqual([2, "slow", 0, 120, 70]);
  });
  it("a revoked token flags the account and tells who can reconnect it", async () => {
    graph([[/POST \/ig1\/media$/, { __status: 400, error: { code: 190, message: "expired" } }]]);
    due(target());
    db.on(/FROM social_accounts a JOIN brands b ON b.id = a.brand_id JOIN tenants/, [{ name: "Café", username: "cafe", tenant_id: T, brand_id: 3, brand_name: "Café", tenant_name: "N" }]);
    db.on(/FROM tenant_members m JOIN users u/, [{ user_id: 2, email: "boss@example.com" }]);
    await run();
    expect(db.find(/SET status = 'reconnect_required'/)).toBeTruthy();
    expect(__test.emailDryRuns[0].subject).toContain("@cafe");
  });
  it("skips a target another worker holds", async () => {
    const calls = graph([]);
    due(target());
    db.on(/SET locked_until = UTC_TIMESTAMP\(\) \+ INTERVAL 3 MINUTE/, { affectedRows: 0, insertId: 0 });
    expect(await run()).toEqual({ advanced: 0 });
    expect(calls).toEqual([]);
  });
  it("retry resends only what failed", async () => {
    as("editor");
    db.on(/FROM social_posts p JOIN brands b ON b.id = p.brand_id LEFT JOIN/, [postRow({ status: "partially_failed" })]);
    expect((await req("post", "/api/app/posts/40/retry")).status).toBe(200);
    expect(db.find(/SET status = 'pending', attempts = 0/)!.sql).toContain("AND status = 'failed'");
  });
  it("connects: sealed candidates, then only the picked ones, inside the limit", async () => {
    as("admin");
    const url = new URL((await req("get", "/api/app/brands/3/meta/connect-url")).body.url);
    graph([[/oauth\/access_token/, { access_token: "u" }], [/me\/accounts/, { data: [{ id: "pg", name: "Café", access_token: "PAGE-SECRET", instagram_business_account: { id: "ig1", username: "cafe" } }] }]]);
    const back = await req("get", `/api/social/meta/callback?code=x&state=${encodeURIComponent(url.searchParams.get("state")!)}`);
    expect(back.headers.location).toMatch(/^\/app\/accounts\?connection=\w{26}&brand=3$/);
    const ins = db.find(/INSERT INTO meta_connections/)!;
    expect(String(ins.params[4])).not.toContain("PAGE-SECRET");
    db.on(/SELECT \* FROM meta_connections/, [{ id: 1, brand_id: 3, payload_enc: ins.params[4], key_id: ins.params[5] }]);
    const list = await req("get", "/api/app/meta/connections/X");
    expect(list.body.items.map((i: any) => i.key)).toEqual(["facebook:pg", "instagram:ig1"]);
    expect(JSON.stringify(list.body)).not.toContain("PAGE-SECRET");
    expect((await req("post", "/api/app/meta/connections/X", { keys: ["instagram:ig1"] })).body.connected).toBe(1);
    expect(db.findAll(/INSERT INTO social_accounts/)).toHaveLength(1);
    db.on(/COUNT\(\*\) AS c FROM social_accounts/, [{ c: 50 }]);
    expect((await req("post", "/api/app/meta/connections/X", { keys: ["facebook:pg"] })).status).toBe(402);
  });
  it("the callback refuses someone else's state", async () => {
    as("viewer");
    expect((await req("get", "/api/social/meta/callback?code=x&state=bad")).headers.location).toContain("errors.connectExpired");
  });
  it("disconnecting drops the token and cancels what was waiting", async () => {
    as("admin");
    db.on(/FROM social_accounts a WHERE a.id/, [{ id: 11, brand_id: 3 }]);
    expect((await req("delete", "/api/app/accounts/11")).status).toBe(200);
    expect(db.find(/token_enc = NULL/)).toBeTruthy();
    expect(db.find(/SET status = 'canceled'/)).toBeTruthy();
  });
  it("syncs comments without our own, and insights, only with the extra permissions", async () => {
    const s = __test.sealToken("t");
    db.on(/t.remote_id, p.id AS post_id/, [{ target_id: 70, remote_id: "m1", tenant_id: T, brand_id: 3, network: "instagram", external_id: "ig1", username: "cafe", token_enc: s.blob, token_key_id: s.keyId }]);
    graph([[/m1\/comments/, { data: [{ id: "1", text: "Nice", username: "ana", timestamp: "2026-12-01T00:00:00+0000" }, { id: "2", text: "Thanks", username: "cafe" }] }], [/m1\/insights/, { data: [{ name: "reach", values: [{ value: 9 }] }, { name: "views", values: [{ value: 12 }] }, { name: "total_interactions", values: [{ value: 3 }] }] }]]);
    expect(await __test.syncComments(1000)).toBe(0);
    process.env.META_EXTENDED_SCOPES = "1";
    expect(await __test.syncComments(1000)).toBe(1);
    await __test.syncInsights(1000);
    expect(db.find(/INSERT INTO post_insights/)!.params).toEqual([70, 9, 12, 3]);
  });
  it("replies once, and reopens the comment when Meta refuses", async () => {
    as("editor");
    const s = __test.sealToken("t");
    db.on(/SELECT c\.\*, a.network/, [{ id: 8, brand_id: 3, external_id: "cm", network: "facebook", account_status: "active", token_enc: s.blob, token_key_id: s.keyId, message: "hi" }]);
    const calls = graph([[/cm\/comments/, { id: "r1" }]]);
    expect((await req("post", "/api/app/inbox/8/reply", { message: "Thanks" })).status).toBe(200);
    expect(calls).toEqual(["POST /cm/comments"]);
    graph([[/cm\/comments/, { __status: 400, error: { code: 100, message: "no" } }]]);
    expect((await req("post", "/api/app/inbox/8/reply", { message: "Thanks" })).status).toBe(502);
    expect(db.find(/SET status = 'open', reply_text = NULL/)).toBeTruthy();
    db.on(/SET status = 'replied'/, { affectedRows: 0, insertId: 0 });
    expect((await req("post", "/api/app/inbox/8/reply", { message: "Thanks" })).status).toBe(409);
  });
});

describe("AI and credits", () => {
  const text = (body = {}) => req("post", "/api/app/ai/text", { brand_id: 3, mode: "caption", brief: "New roast", ...body });
  it("is off without a key and charges nothing", async () => {
    delete process.env.ANTHROPIC_API_KEY;
    as("editor");
    expect((await text()).body.error).toBe("errors.aiUnavailable");
    expect(db.find(/UPDATE tenant_credits/)).toBeUndefined();
  });
  it("charges one credit for a caption", async () => {
    as("editor");
    __test.setText(async () => ({ options: ["Hola"] }));
    expect((await text()).body.options).toEqual(["Hola"]);
    expect(db.find(/INSERT INTO credit_ledger \(tenant_id, user_id, delta, reason, job_id\)/)!.params.slice(0, 4)).toEqual([T, 1, -1, "caption"]);
  });
  it("gives the credit back when the model fails", async () => {
    as("editor");
    __test.setText(async () => ({ options: [] }));
    expect((await text()).status).toBe(502);
    expect(db.find(/'refund'/)!.params.slice(0, 2)).toEqual([T, 1]);
  });
  it("without enough credits nothing runs", async () => {
    as("editor");
    const fn = vi.fn();
    __test.setText(fn);
    db.on(/UPDATE tenant_credits SET extra_balance = extra_balance - /, { affectedRows: 0, insertId: 0 });
    const r = await text();
    expect([r.status, r.body.error]).toEqual([402, "errors.noCredits"]);
    expect(fn).not.toHaveBeenCalled();
  });
  it("plans a month, dropping days outside it, and applies once", async () => {
    as("editor");
    const month = new Date(Date.now() + 40 * 86_400_000).toISOString().slice(0, 7);
    const it0 = { date: `${month}-10`, time: "10:00", post_type: "post", topic: "A", caption: "a", visual_brief: "v" };
    __test.setText(async () => ({ items: [it0, { ...it0, date: "2020-01-01" }, { ...it0, time: "99:99" }] }));
    const r = await req("post", "/api/app/plans", { brand_id: 3, month, count: 5 });
    expect(r.body.plan.items).toEqual([it0]);
    db.on(/FROM content_plans c JOIN brands/, [{ id: 2, brand_id: 3, timezone: "UTC", items: JSON.stringify([it0, it0]), month, goal: "" }]);
    expect((await req("post", "/api/app/plans/2/apply", { indexes: [1] })).body.created).toBe(1);
    db.on(/UPDATE content_plans/, { affectedRows: 0, insertId: 0 });
    expect((await req("post", "/api/app/plans/2/apply", { indexes: [1] })).body.error).toBe("errors.planApplied");
  });
  describe("media", () => {
    beforeEach(() => {
      process.env.FAL_KEY = "k";
      process.env.BLOB_READ_WRITE_TOKEN = "b";
    });
    const job = { id: 9, tenant_id: T, brand_id: 3, user_id: 1, kind: "image", credits: 4, provider: "fal", status: "running", status_url: "https://queue.fal.run/s", response_url: "https://queue.fal.run/r", created_at: new Date().toISOString() };
    it("queues with fal and refunds when it is refused", async () => {
      as("editor");
      __test.setHttp((async () => new Response(JSON.stringify({ status_url: job.status_url, response_url: job.response_url }))) as any);
      expect((await req("post", "/api/app/ai/media", { brand_id: 3, kind: "image", prompt: "coffee" })).status).toBe(202);
      __test.setHttp((async () => new Response("{}", { status: 500 })) as any);
      expect((await req("post", "/api/app/ai/media", { brand_id: 3, kind: "image", prompt: "coffee" })).status).toBe(502);
      expect(db.find(/'refund'/)!.params.slice(0, 2)).toEqual([T, 4]);
    });
    it("copies the finished file to our storage", async () => {
      db.on(/SELECT \* FROM ai_jobs/, [job]);
      __test.setHttp((async (u: string) => (u.endsWith("/s") ? new Response('{"status":"COMPLETED"}') : u.endsWith("/r") ? new Response('{"images":[{"url":"https://v3.fal.media/x.jpg"}]}') : new Response("bytes", { headers: { "content-type": "image/jpeg" } }))) as any);
      __test.setBlobPut(async (p) => `https://blob/${p}`);
      await __test.advanceJob(9);
      expect(db.find(/INSERT INTO media_assets/)!.params).toContain("https://blob/brands/3/ai/image-9.jpg");
      expect(db.find(/'refund'/)).toBeUndefined();
    });
    it("refunds a refused job and never downloads from unknown hosts", async () => {
      db.on(/SELECT \* FROM ai_jobs/, [job]);
      __test.setHttp((async () => new Response('{"status":"COMPLETED","error":"x","error_type":"content_policy_violation"}')) as any);
      await __test.advanceJob(9);
      expect(db.find(/UPDATE ai_jobs SET status = 'failed'/)!.params[0]).toBe("errors.aiRefused");
      const seen: string[] = [];
      __test.setHttp((async (u: string) => (seen.push(u), u.endsWith("/s") ? new Response('{"status":"COMPLETED"}') : new Response('{"images":[{"url":"http://169.254.169.254/"}]}'))) as any);
      await __test.advanceJob(9);
      expect(seen).toEqual([job.status_url, job.response_url]);
    });
  });
  it("registers uploads only from our storage and the brand's folder", async () => {
    as("editor");
    const m = { brand_id: 3, mime_type: "image/jpeg", url: JPG };
    expect((await req("post", "/api/app/media", m)).status).toBe(201);
    expect((await req("post", "/api/app/media", { ...m, url: JPG.replace("/3/", "/4/") })).status).toBe(400);
    expect((await req("post", "/api/app/media", { ...m, url: "https://evil.example/brands/3/a.jpg" })).status).toBe(400);
    expect((await req("post", "/api/app/media/token", { brand_id: 3, filename: "a.gif", content_type: "image/gif", size: 5 })).body.error).toBe("validation.media.type");
    db.on(/FROM media_assets m WHERE/, [{ id: 1, url: JPG }]);
    db.on(/FROM social_post_media pm/, [{ x: 1 }]);
    expect((await req("delete", "/api/app/media/1")).status).toBe(409);
  });
  it("saves designs and rejects huge ones", async () => {
    as("editor");
    const d = { brand_id: 3, name: "A", format: "square", doc: { format: "square", background: "#fff", layers: [] } };
    expect((await req("post", "/api/app/designs", d)).status).toBe(201);
    expect((await req("post", "/api/app/designs", { ...d, doc: { ...d.doc, layers: [{ text: "x".repeat(400_001) }] } })).status).toBe(413);
  });
});

describe("billing", () => {
  const api = { createCustomer: vi.fn(async () => "cus_1"), expireCheckouts: vi.fn(async () => undefined), createCheckout: vi.fn(async () => "https://checkout"), createPortal: vi.fn(async () => "https://portal"), getSubscription: vi.fn(), listSubscriptions: vi.fn(async () => []), getInvoice: vi.fn(), constructWebhookEvent: vi.fn() };
  const sub = (over = {}) => ({ id: "sub_1", status: "active", customer: "cus_1", price_id: "price_agency", current_period_end: 2_000_000_000, cancel_at_period_end: false, ...over });
  const tenant = { id: T, name: "Acme", plan_key: "free", subscription_status: "none", stripe_customer_id: "cus_1", stripe_subscription_id: null };
  beforeEach(() => {
    vi.clearAllMocks();
    __test.setBillingApi(api as any);
    db.on(/SELECT plan_key FROM plans WHERE stripe_price_id/, (p) => (p[0] === "price_agency" ? [{ plan_key: "agency" }] : []));
    db.on(/FROM tenant_members m JOIN users u/, [{ user_id: 1, email: "o@example.com" }]);
  });
  it("new customers go to Checkout, paying ones to the portal", async () => {
    signIn(db, {}, [{ tenant_id: T, role: "owner" }]);
    db.on(/SELECT stripe_price_id FROM plans/, [{ stripe_price_id: "price_agency" }]);
    withPlan(db, { plan_key: "free", subscription_status: "none", stripe_customer_id: null });
    expect((await req("post", "/api/app/billing/checkout", { plan: "agency" })).body.url).toBe("https://checkout");
    db.once(/SELECT \* FROM tenants/, [{ id: T, plan_key: "agency", subscription_status: "active", stripe_customer_id: "cus_1" }]);
    expect((await req("post", "/api/app/billing/checkout", { plan: "pro" })).body.url).toBe("https://portal");
    expect(api.createCheckout).toHaveBeenCalledTimes(1);
  });
  it("mirrors a subscription and emails once", async () => {
    db.on(/SELECT \* FROM tenants WHERE stripe_customer_id/, [tenant]);
    await __test.syncSubscription(sub());
    expect(db.find(/SET stripe_subscription_id/)!.params[1]).toBe("agency");
    expect(__test.emailDryRuns[0].template).toBe("plan_started");
    db.on(/UPDATE tenants SET (subscription_status|cancel_at)/, { affectedRows: 0, insertId: 0 });
    db.reset();
    db.on(/SELECT \* FROM tenants WHERE stripe_customer_id/, [{ ...tenant, plan_key: "enterprise" }]);
    db.on(/SELECT plan_key FROM plans/, [{ plan_key: "agency" }]);
    await __test.syncSubscription(sub());
    expect(db.find(/SET stripe_subscription_id/)!.params[1]).toBe("enterprise");
  });
  it("ignores unknown prices and stale subscriptions", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    db.on(/SELECT \* FROM tenants WHERE stripe_customer_id/, [{ ...tenant, stripe_subscription_id: "sub_2", subscription_status: "active" }]);
    await __test.syncSubscription(sub({ price_id: "price_other_app" }));
    await __test.syncSubscription(sub({ status: "canceled" }));
    expect(db.find(/UPDATE tenants/)).toBeUndefined();
  });
  it("webhook: bad signature 400, other apps' customers ignored", async () => {
    process.env.STRIPE_WEBHOOK_SECRET = "wh";
    const hook = () => request(app).post("/api/webhooks/stripe").set("stripe-signature", "s").send({});
    api.constructWebhookEvent.mockImplementationOnce(() => {
      throw new Error("bad");
    });
    expect((await hook()).status).toBe(400);
    api.constructWebhookEvent.mockReturnValue({ type: "customer.subscription.updated", data: { object: { id: "sub_x", customer: "cus_other" } } });
    expect((await hook()).body.ignored).toBe(true);
    expect(api.getSubscription).not.toHaveBeenCalled();
  });
});

describe("command center", () => {
  const admin = (role: any) => signIn(db, { platform_role: role });
  it("can't overwrite a plan Stripe manages, except with Enterprise", async () => {
    admin("admin");
    db.on(/SELECT subscription_status, plan_key FROM tenants/, [{ subscription_status: "active", plan_key: "pro" }]);
    expect((await req("patch", "/api/admin/tenants/7", { plan_key: "agency" })).status).toBe(409);
    expect((await req("patch", "/api/admin/tenants/7", { plan_key: "enterprise", max_brands: 40 })).status).toBe(200);
  });
  it("grants credits with a ledger row", async () => {
    admin("admin");
    withPlan(db);
    expect((await req("post", "/api/admin/tenants/7/credits", { amount: 100 })).status).toBe(200);
    expect(db.find(/'admin_grant'/)!.params).toEqual([7, 1, 100]);
  });
  it("admins can't grant roles or touch the platform team; the last owner stays", async () => {
    admin("admin");
    db.on(/SELECT id, platform_role FROM users WHERE id/, [{ id: 2, platform_role: "owner" }]);
    expect((await req("patch", "/api/admin/users/2", { platform_role: "admin" })).status).toBe(403);
    expect((await req("patch", "/api/admin/users/2", { status: "suspended" })).status).toBe(403);
    db.once(/FROM user_sessions/, [{ session_id: 1, id: 1, platform_role: "owner" }]);
    db.on(/platform_role = 'owner' AND status = 'active' FOR UPDATE/, [{ id: 2 }]);
    expect((await req("patch", "/api/admin/users/2", { status: "suspended" })).body.error).toBe("errors.lastOwner");
  });
  it("approving the waitlist emails once", async () => {
    admin("owner");
    db.on(/FROM waitlist WHERE id/, [{ email: "w@example.com", locale: "es" }]);
    await req("patch", "/api/admin/waitlist/4", { status: "approved" });
    db.on(/INSERT IGNORE INTO email_notices/, { affectedRows: 0, insertId: 0 });
    await req("patch", "/api/admin/waitlist/4", { status: "approved" });
    expect(__test.emailDryRuns).toHaveLength(1);
  });
  it("validates settings before writing any", async () => {
    admin("owner");
    expect((await req("put", "/api/admin/settings", { signup_mode: "waitlist", session_days: "900" })).status).toBe(400);
    expect((await req("put", "/api/admin/settings", { app_version: "9" })).status).toBe(400);
    expect(db.find(/INSERT INTO system_settings/)).toBeUndefined();
    expect((await req("put", "/api/admin/settings", { signup_mode: "waitlist" })).status).toBe(200);
  });
  it("hides money and audit from support", async () => {
    admin("support");
    db.on(/AS mrr_cents/, [{ mrr_cents: 7900, tenants: 3 }]);
    db.on(/FROM audit_log/, [{ id: 1, action: "x", entity: "y", created_at: "2026-01-01 00:00:00" }]);
    const r = await req("get", "/api/admin/overview");
    expect([r.body.kpis.mrr_cents, r.body.kpis.tenants, r.body.recent_audit]).toEqual([0, 3, []]);
  });
});

describe("MCP", () => {
  const token = `gp_${"x".repeat(40)}`;
  const rpc = (method: string, params?: object) => request(app).post("/api/mcp").set("Authorization", `Bearer ${token}`).send({ jsonrpc: "2.0", id: 1, method, params });
  it("needs a live token", async () => {
    expect((await rpc("tools/list")).status).toBe(401);
  });
  it("lists tools, creates a draft, and obeys the role", async () => {
    db.on(/FROM api_tokens k/, [{ id: 1, tenant_id: T, user_id: 1 }]);
    signIn(db, {}, [{ tenant_id: T, role: "editor" }]);
    withPlan(db);
    expect((await rpc("tools/list")).body.result.tools).toHaveLength(4);
    const made = await rpc("tools/call", { name: "social_create_post", arguments: { brand_id: 3, caption: "Hi" } });
    expect(JSON.parse(made.body.result.content[0].text).status).toBe("draft");
    expect((await rpc("nope")).body.error.code).toBe(-32601);
    db.once(/FROM tenant_members m JOIN tenants/, [{ member_id: 1, tenant_id: T, tenant_status: "active", role: "viewer", all_brands: 1, plan_key: "agency", subscription_status: "active" }]);
    expect((await rpc("tools/call", { name: "social_create_post", arguments: { brand_id: 3, caption: "Hi" } })).body.result).toMatchObject({ isError: true });
  });
});
