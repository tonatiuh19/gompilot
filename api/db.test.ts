/** The real DB wrapper over a scripted pool: which failures are retried, and which never are. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { __test } from "./index";

const lost = Object.assign(new Error("lost"), { code: "PROTOCOL_CONNECTION_LOST" });
function fakePool(o: { ping?: Array<Error | null>; query?: Array<Error | null>; connect?: Array<Error | null> }) {
  const step = (list: Array<Error | null> | undefined, value: unknown) => vi.fn(async () => { const e = list?.shift(); if (e) throw e; return value; });
  const conn = () => ({ ping, query, release, destroy, beginTransaction: vi.fn(async () => undefined), commit: vi.fn(async () => undefined), rollback: vi.fn(async () => undefined) });
  const [ping, query, release, destroy] = [step(o.ping, undefined), step(o.query, [{ affectedRows: 1, insertId: 5 }]), vi.fn(), vi.fn()];
  const connect = step(o.connect, null);
  const pool = { query, getConnection: vi.fn(async () => (await connect(), conn())) };
  __test.setPool(pool as any);
  return { ping, query, release, destroy, pool };
}
afterEach(() => __test.setPool(null));
const db = () => __test.realDb();

describe("database retries", () => {
  it("never repeats a write that may have been applied", async () => {
    const p = fakePool({ query: [lost] });
    await expect(db().exec("UPDATE tenant_credits SET x = x - 1")).rejects.toBe(lost);
    expect(p.query).toHaveBeenCalledTimes(1);
    expect(p.release).toHaveBeenCalledTimes(1);
  });
  it("replaces a dropped connection before writing", async () => {
    const p = fakePool({ ping: [lost] });
    expect(await db().exec("INSERT")).toEqual({ affectedRows: 1, insertId: 5 });
    expect([p.destroy.mock.calls.length, p.pool.getConnection.mock.calls.length, p.query.mock.calls.length]).toEqual([1, 2, 1]);
  });
  it("retries a connect that timed out, for writes and transactions", async () => {
    const t = Object.assign(new Error("t"), { code: "ETIMEDOUT" });
    fakePool({ connect: [t, null, t] });
    expect((await db().exec("INSERT")).insertId).toBe(5);
    expect(await db().tx(async () => "ok")).toBe("ok");
  });
  it("retries reads, but not SQL errors", async () => {
    const p = fakePool({ query: [lost] });
    await db().query("SELECT 1");
    expect(p.query).toHaveBeenCalledTimes(2);
    const bad = Object.assign(new Error("dup"), { code: "ER_DUP_ENTRY" });
    fakePool({ query: [bad] });
    await expect(db().query("SELECT 1")).rejects.toBe(bad);
  });
});
