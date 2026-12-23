/**
 * In-memory fake DB for the `unit` test project (no network, milliseconds per test).
 *
 * Not a SQL engine: tests register responders keyed by a regex over the normalized SQL.
 * Unmatched SELECTs return [] and unmatched writes return { affectedRows: 1, insertId: n },
 * so a test only stubs the queries that matter for the path it asserts. Every call is
 * recorded in `calls` for assertions (e.g. "tenant_id was scoped").
 *
 *   const fake = installFakeDb();
 *   fake.on(/FROM users WHERE email/, () => [{ id: 1, status: "active" }]);
 *   ...
 *   expect(fake.find(/INSERT INTO otp_codes/)).toBeTruthy();
 */
import { __test, type Db, type DbResult } from "./index";

type Reply = unknown[] | DbResult | ((params: unknown[], sql: string) => unknown[] | DbResult | Promise<unknown[] | DbResult>);
type Responder = { re: RegExp; reply: Reply; once: boolean };
export type FakeCall = { sql: string; params: unknown[]; kind: "query" | "exec" };

export interface FakeDb extends Db {
  calls: FakeCall[];
  on(re: RegExp, reply: Reply): FakeDb;
  once(re: RegExp, reply: Reply): FakeDb;
  find(re: RegExp): FakeCall | undefined;
  findAll(re: RegExp): FakeCall[];
  reset(): void;
}

const norm = (sql: string) => sql.replace(/\s+/g, " ").trim();

export function createFakeDb(): FakeDb {
  let responders: Responder[] = [];
  let nextId = 1000;
  const calls: FakeCall[] = [];

  async function resolve(sql: string, params: unknown[], kind: "query" | "exec") {
    const s = norm(sql);
    calls.push({ sql: s, params, kind });
    const idx = responders.findIndex((r) => r.re.test(s));
    if (idx >= 0) {
      const r = responders[idx];
      if (r.once) responders.splice(idx, 1);
      const out = typeof r.reply === "function" ? await r.reply(params, s) : r.reply;
      return out;
    }
    return /^\s*(SELECT|WITH)/i.test(s) ? [] : { affectedRows: 1, insertId: ++nextId };
  }

  const fake: FakeDb = {
    calls,
    async query(sql, params = []) {
      const out = await resolve(sql, params, "query");
      return (Array.isArray(out) ? out : []) as any[];
    },
    async exec(sql, params = []) {
      const out = await resolve(sql, params, "exec");
      if (Array.isArray(out)) return { affectedRows: out.length, insertId: 0 };
      return { affectedRows: Number((out as DbResult).affectedRows ?? 1), insertId: Number((out as DbResult).insertId ?? ++nextId) };
    },
    async tx(fn) {
      return fn(fake);
    },
    on(re, reply) {
      responders.push({ re, reply, once: false });
      return fake;
    },
    once(re, reply) {
      // `once` responders take priority over persistent ones.
      responders.unshift({ re, reply, once: true });
      return fake;
    },
    find: (re) => calls.find((c) => re.test(c.sql)),
    findAll: (re) => calls.filter((c) => re.test(c.sql)),
    reset() {
      responders = [];
      calls.splice(0);
    },
  };
  return fake;
}

/** Install a fresh fake as the API's DB (call in beforeEach). */
export function installFakeDb(): FakeDb {
  const fake = createFakeDb();
  __test.setDb(fake);
  __test.clearEmails();
  __test.clearSettingsCache();
  __test.setEmailTransport(null);
  __test.setText(null);
  __test.setHttp(null);
  __test.setBlobPut(null);
  __test.setBillingApi(null);
  return fake;
}

export const SESSION_TOKEN = "test-session-token";
export const sessionCookie = `gp_sid=${SESSION_TOKEN}`;

type Role = "owner" | "admin" | "editor" | "viewer" | "client";
/**
 * Make the fake answer the session lookup as a signed-in user.
 * `memberships` drive workspace access (requireTenant); `brands` limits a member to those brand ids.
 */
export function signIn(
  fake: FakeDb,
  user: Partial<{ id: number; email: string; full_name: string; platform_role: "owner" | "admin" | "support" | "finance" | null; active_tenant_id: number | null }> = {},
  memberships: Array<{ tenant_id: number; role: Role; tenant_status?: string; plan?: string; brands?: number[] }> = [],
) {
  const u = { id: 1, email: "me@example.com", full_name: "Me Tester", platform_role: null, active_tenant_id: memberships[0]?.tenant_id ?? null, ...user };
  fake.on(/FROM user_sessions s JOIN users u/, () => [
    { session_id: 99, active_tenant_id: u.active_tenant_id, id: u.id, public_id: "PUB", email: u.email, full_name: u.full_name, locale: "en", platform_role: u.platform_role },
  ]);
  fake.on(/FROM tenant_members m JOIN tenants t ON t.id = m.tenant_id WHERE m.user_id = \?/, () =>
    memberships.map((m) => ({
      member_id: 500 + m.tenant_id,
      tenant_id: m.tenant_id,
      tenant_name: `Tenant ${m.tenant_id}`,
      tenant_slug: `t-${m.tenant_id}`,
      tenant_status: m.tenant_status ?? "active",
      role: m.role,
      all_brands: m.brands || m.role === "client" ? 0 : 1,
      plan_key: m.plan ?? "agency",
      subscription_status: "active",
      past_due_since: null,
    })),
  );
  fake.on(/SELECT brand_id FROM member_brands WHERE member_id/, () => (memberships[0]?.brands ?? []).map((brand_id) => ({ brand_id })));
  return u;
}

export const PLAN_ROWS = [
  { plan_key: "free", name: "Free", price_cents: 0, currency: "usd", is_public: 1, max_brands: 1, max_accounts: 2, max_seats: 2, max_posts_month: 15, monthly_credits: 10, stripe_price_id: null },
  { plan_key: "agency", name: "Agency", price_cents: 7900, currency: "usd", is_public: 1, max_brands: 15, max_accounts: 50, max_seats: 20, max_posts_month: 0, monthly_credits: 1000, stripe_price_id: "price_agency" },
  { plan_key: "enterprise", name: "Enterprise", price_cents: 0, currency: "usd", is_public: 0, max_brands: 100, max_accounts: 500, max_seats: 200, max_posts_month: 0, monthly_credits: 3000, stripe_price_id: null },
];
/** Plan catalog + workspace row, for paths that read limits or credits. */
export function withPlan(fake: FakeDb, tenant: Record<string, unknown> = {}) {
  fake.on(/SELECT \* FROM plans/, PLAN_ROWS);
  fake.on(/SELECT \* FROM tenants WHERE id/, [{ id: 7, name: "Acme", plan_key: "agency", subscription_status: "active", stripe_customer_id: "cus_1", ...tenant }]);
}
