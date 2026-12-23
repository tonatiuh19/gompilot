/** vercel.json decides what production serves; local dev never runs it. */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const cfg = JSON.parse(readFileSync("vercel.json", "utf8"));
const seo = readFileSync("client/seo/pages.ts", "utf8");
const app = readFileSync("client/App.tsx", "utf8");
const api = readFileSync("api/index.ts", "utf8");
const serve = (path: string) => {
  const r = cfg.routes.filter((x: any) => !x.continue).find((x: any) => new RegExp(`^${x.src}$`).test(path));
  return { status: r.status ?? 200, dest: path.replace(new RegExp(`^${r.src}$`), r.dest), noindex: /noindex/.test(r.headers?.["X-Robots-Tag"] ?? "") };
};
const pages = [...app.matchAll(/<Route path="([\w-]+)"/g)].map((m) => m[1]);
const portal = /PORTAL = \/\^\\\/\(([^)]+)\)/.exec(seo)![1].split("|");

describe("vercel.json", () => {
  it("serves every marketing page, in both languages, and lets search engines in", () => {
    expect(pages.length).toBeGreaterThan(7);
    // /login and /signup only forward to the portal.
    const forwards = ["login", "signup"];
    for (const p of forwards.flatMap((x) => [`/${x}`, `/es/${x}`])) expect([p, serve(p)]).toEqual([p, { status: 200, dest: "/app.html", noindex: true }]);
    const indexed = pages.filter((x) => !forwards.includes(x));
    for (const p of ["", "/es", ...indexed.flatMap((x) => [`/${x}`, `/es/${x}`])]) expect([p, serve(p || "/")]).toEqual([p, { status: 200, dest: `${p}/index.html`, noindex: false }]);
    // A new page also needs its SEO entry.
    expect([...seo.matchAll(/key: "\w+", path: "\/([\w-]+)"/g)].map((m) => m[1]).sort()).toEqual([...indexed].sort());
  });
  it("serves the portal, hidden from search engines", () => {
    for (const p of portal.flatMap((x) => [`/${x}`, `/${x}/a/b`])) expect([p, serve(p)]).toEqual([p, { status: 200, dest: "/app.html", noindex: true }]);
  });
  it("answers 404 for the rest", () => {
    for (const p of ["/nope", "/application", "/es/nope"]) expect([p, serve(p).status]).toEqual([p, 404]);
  });
  it("runs every cron the API has", () => {
    const crons = [...api.matchAll(/"(\/api\/cron\/[\w-]+)"/g)].map((m) => m[1]).sort();
    expect(cfg.crons.map((c: any) => c.path).sort()).toEqual(crons);
    expect(serve("/api/cron/cleanup").dest).toBe("/api/index.ts");
  });
});
