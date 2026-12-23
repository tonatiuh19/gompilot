/** Every route in api/index.ts, by its guard: 401 signed out, 403 for each role that lacks the permission. */
import { readFileSync } from "node:fs";
import path from "node:path";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { PLATFORM_PERMS, TENANT_PERMS, type PlatformRole, type TenantRole } from "../shared/api";
import { createServer } from "./index";
import { installFakeDb, sessionCookie, signIn, type FakeDb } from "./testFakeDb";

const src = readFileSync(path.join(import.meta.dirname, "index.ts"), "utf8");
const marks = [...src.matchAll(/app\.(get|post|put|patch|delete)\(\s*"([^"]+)"/g)];
const routes = marks.map((m, i) => {
  const head = src.slice(m.index!, marks[i + 1]?.index ?? src.length).split("route(")[0];
  const g = head.match(/require(Tenant|Platform)\((?:"([^"]+)"|null)/);
  return { method: m[1] as "get", url: m[2].replace(/:\w+/g, "1"), kind: g?.[1] ?? (head.includes("requireAuth") ? "Auth" : head.includes("requireCron") ? "Cron" : "Public"), perm: g?.[2] ?? null };
});
const app = createServer();
let db: FakeDb;
beforeEach(() => void (db = installFakeDb()));
const call = (r: (typeof routes)[number], cookie = true) => {
  const q = request(app)[r.method](r.url);
  return cookie ? q.set("Cookie", sessionCookie) : q;
};

describe("route guards", () => {
  it("leaves only the expected routes public", () => {
    expect(routes.filter((r) => r.kind === "Public").map((r) => `${r.method} ${r.url}`).sort()).toEqual([
      "get /api/auth/me", "get /api/config", "get /api/health", "get /api/invites/1", "get /api/review/1",
      "post /api/auth/logout", "post /api/auth/otp/request", "post /api/auth/otp/verify", "post /api/mcp", "post /api/review/1/posts/1", "post /api/waitlist", "post /api/webhooks/stripe",
    ]);
  });
  it.each(routes.filter((r) => ["Tenant", "Platform", "Auth"].includes(r.kind)))("$method $url needs a session", async (r) => {
    expect((await call(r, false)).status).toBe(401);
  });
  const denied = routes.flatMap((r) => {
    if (!r.perm) return [];
    const roles = r.kind === "Tenant" ? (["owner", "admin", "editor", "viewer", "client"] as TenantRole[]).filter((x) => !(TENANT_PERMS as any)[r.perm!].includes(x)) : (["owner", "admin", "support", "finance"] as PlatformRole[]).filter((x) => !(PLATFORM_PERMS as any)[r.perm!].includes(x));
    return roles.map((role) => ({ ...r, role }));
  });
  it.each(denied)("$method $url rejects $role", async (r) => {
    if (r.kind === "Tenant") signIn(db, {}, [{ tenant_id: 7, role: r.role as TenantRole }]);
    else signIn(db, { platform_role: r.role as PlatformRole });
    const res = await call(r);
    expect(res.status).toBe(403);
    expect(db.calls.every((c) => c.kind === "query")).toBe(true);
  });
  it.each(routes.filter((r) => r.kind === "Platform"))("$method $url rejects a customer who owns a workspace", async (r) => {
    signIn(db, {}, [{ tenant_id: 7, role: "owner" }]);
    expect((await call(r)).status).toBe(403);
  });
  it.each(routes.filter((r) => r.kind === "Tenant"))("$method $url rejects another workspace's id", async (r) => {
    signIn(db, {}, [{ tenant_id: 7, role: "owner" }]);
    const res = await call(r).set("X-Tenant-Id", "8");
    expect([res.status, res.body.error]).toEqual([403, "errors.noTenantAccess"]);
  });
  it("suspended workspaces keep only billing", async () => {
    signIn(db, {}, [{ tenant_id: 7, role: "owner", tenant_status: "suspended" }]);
    expect((await request(app).get("/api/app/posts").set("Cookie", sessionCookie)).status).toBe(423);
    db.on(/SELECT \* FROM tenants/, [{ id: 7, plan_key: "free" }]);
    expect((await request(app).get("/api/app/billing").set("Cookie", sessionCookie)).status).toBe(200);
  });
  it("cron needs its secret", async () => {
    process.env.CRON_SECRET = "s3cret";
    try {
      for (const r of routes.filter((x) => x.kind === "Cron")) {
        expect((await call(r, false)).status).toBe(401);
        expect((await call(r, false).set("Authorization", "Bearer s3cret")).status).toBe(200);
      }
    } finally {
      delete process.env.CRON_SECRET;
    }
  });
  it("blocks cross-site writes", async () => {
    signIn(db, {}, [{ tenant_id: 7, role: "owner" }]);
    const res = await request(app).post("/api/app/brands").set("Cookie", sessionCookie).set("Origin", "https://evil.example").send({});
    expect([res.status, res.body.error]).toEqual([403, "errors.badOrigin"]);
  });
});
