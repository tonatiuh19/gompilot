/** Runs every grid of one area against TiDB: each sort key, filter value and search must be valid SQL. */
import "dotenv/config";
import crypto from "node:crypto";
import fs from "node:fs";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { __test, createServer, sha256 } from "./index";
import { cleanupByPrefix, createIntegrationTestPool, fixturePrefix } from "./testDbCleanup";

/** Every grid in api/index.ts with its real sort keys and filter values, read from the source so none is forgotten. */
function grids() {
  const src = fs.readFileSync(new URL("./index.ts", import.meta.url), "utf8");
  const consts = new Map([...src.matchAll(/const (\w+_GRID): GridSpec = (\{[\s\S]*?\n\s*\});/g)].map((m) => [m[1], m[2]]));
  const out: Array<{ path: string; sorts: string[]; filters: Array<[string, string]> }> = [];
  for (const block of src.split(/\n {2}app\.(?=get|post|put|patch|delete)/)) {
    const path = /^get\(\s*"(\/api\/[^"]+)"/.exec(block)?.[1];
    if (!path || !block.includes("parseGridQuery(req.query")) continue;
    const spec = consts.get(/parseGridQuery\(req\.query as any, (\w+_GRID)/.exec(block)?.[1] ?? "") ?? block;
    const sorts = [.../sortMap: \{([^}]*)\}/.exec(spec)![1].matchAll(/(\w+): "/g)].map((m) => m[1]);
    const filters = [...spec.matchAll(/(\w+): \{ column: "[^"]+", values: \[([^\]]*)\]/g)].flatMap((m) => [...m[2].matchAll(/"([^"]+)"/g)].map((v) => [m[1], v[1]] as [string, string]));
    out.push({ path, sorts, filters });
  }
  return out;
}

export function gridSuite(area: "app" | "admin", expected: string[]) {
  describe.skipIf(!process.env.DB_HOST)(`${area} grids on TiDB`, () => {
    const prefix = fixturePrefix(`grid${area}`);
    const app = createServer();
    const pool = (process.env.DB_HOST ? createIntegrationTestPool() : null)!;
    const all = grids().filter((g) => g.path.startsWith(`/api/${area}/`));
    let cookie = "";
    beforeAll(async () => {
      __test.setDb(null);
      const [u] = (await pool.query("INSERT INTO users (public_id, email, full_name, platform_role) VALUES (?, ?, 'Grid', ?)", [crypto.randomBytes(13).toString("hex").toUpperCase(), `${prefix}u@example.com`, area === "admin" ? "owner" : null])) as any;
      const [t] = (await pool.query("INSERT INTO tenants (public_id, name, slug, business_type, created_by) VALUES (?, 'Grid', ?, 'agency', ?)", [crypto.randomBytes(13).toString("hex").toUpperCase(), prefix.slice(0, -1), u.insertId])) as any;
      await pool.query("INSERT INTO tenant_members (tenant_id, user_id, role, all_brands) VALUES (?, ?, 'owner', 1)", [t.insertId, u.insertId]);
      const token = crypto.randomBytes(32).toString("hex");
      await pool.query("INSERT INTO user_sessions (user_id, token_hash, active_tenant_id, expires_at) VALUES (?, ?, ?, UTC_TIMESTAMP() + INTERVAL 1 DAY)", [u.insertId, sha256(token), t.insertId]);
      cookie = `gp_sid=${token}`;
    });
    afterAll(async () => {
      await cleanupByPrefix(pool, prefix);
      await pool.end();
      await __test.closePool();
    });
    it("covers every grid", () => expect(all.map((g) => g.path).sort()).toEqual(expected));
    it.concurrent.each(all)("$path", async ({ path, sorts, filters }) => {
      expect(sorts.length).toBeGreaterThan(0);
      const queries = [...sorts.map((s) => `sort_by=${s}&sort_dir=ASC&limit=2&page=2`), ...filters.map(([k, v]) => `${k}=${v}`), "q=caf%C3%A9"];
      const got = await Promise.all(queries.map(async (s) => [s, (await request(app).get(`${path}?${s}`).set("Cookie", cookie)).status]));
      expect(got.filter(([, status]) => status !== 200)).toEqual([]);
    });
  });
}
