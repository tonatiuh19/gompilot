/** Every portal string exists in both languages, with the same variables, and every key the code uses is defined. */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import en from "./en.json";
import es from "./es.json";
import { TENANT_PERMS } from "../../../shared/api";

const flat = (o: object, p = ""): Record<string, string> => Object.fromEntries(Object.entries(o).flatMap(([k, v]) => (typeof v === "string" ? [[p + k, v]] : Object.entries(flat(v, `${p}${k}.`)))));
const EN = flat(en);
const ES = flat(es);
const has = (k: string) => k in EN || `${k}_other` in EN;
const vars = (s: string) => (s.match(/{{\w+}}/g) ?? []).sort().join();
const files = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(d, e.name)) : /\.tsx?$/.test(e.name) && !/\.spec\./.test(e.name) ? [join(d, e.name)] : []));
const code = files("client").map((f) => readFileSync(f, "utf8")).join("\n");
const api = readFileSync("api/index.ts", "utf8");

describe("portal copy", () => {
  it("has the same keys and variables in English and Spanish", () => {
    expect(Object.keys(ES)).toEqual(Object.keys(EN));
    for (const k of Object.keys(EN)) expect([k, vars(ES[k])]).toEqual([k, vars(EN[k])]);
  });
  it("defines every literal key the UI uses", () => {
    const used = [...code.matchAll(/\bt\(\s*"([\w.]+)"/g), ...code.matchAll(/(?:labelKey|tabLabelKey|titleKey|section)[=:]\s*"([\w.]+\.[\w.]+)"/g)].map((m) => m[1]);
    expect(used.length).toBeGreaterThan(200);
    expect([...new Set(used)].filter((k) => !has(k))).toEqual([]);
  });
  it("defines keys picked by a condition", () => {
    const used = [...code.matchAll(/"((?:errors|validation|editor|accounts|calendar|review|wizard|aiPage|ai|billing|brands|team|inbox|studio|common)\.[\w.]+)"/g)].map((m) => m[1]);
    expect([...new Set(used)].filter((k) => !has(k) && !(k in TENANT_PERMS))).toEqual([]);
  });
  it("translates every error the API can return", () => {
    const keys = [...new Set([...api.matchAll(/["'`]((?:errors|validation)\.[\w.]+)["'`]/g)].map((m) => m[1]))];
    expect(keys.length).toBeGreaterThan(50);
    expect(keys.filter((k) => !has(k))).toEqual([]);
  });
  it("doesn't join sentences with long dashes", () => {
    for (const [k, v] of [...Object.entries(EN), ...Object.entries(ES)]) expect([k, v.includes("—")]).toEqual([k, false]);
  });
});
