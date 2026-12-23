/** What search engines and link previews get for every URL, and that it stays right in the browser. */
import { existsSync, readFileSync } from "node:fs";
import { act, render as mount } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { BrowserRouter, MemoryRouter, useNavigate } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import vercel from "../../vercel.json";
import manifest from "../../public/site.webmanifest?raw";
import { App } from "@/App";
import { render } from "@/entry-server";
import { planPrices } from "@/lib/plans";
import SeoHead, { applySeo } from "./SeoHead";
import { alternates, headFor, headHtml, robotsTxt, SEO_PAGES, SITE_URL, seoFor, sitemapXml, type HeadTag } from "./pages";

const each = SEO_PAGES.map((p) => [p.path, p] as const);
const attr = (tags: HeadTag[], k: string, v: string, out = "content") => tags.find((t) => t.attrs[k] === v)?.attrs[out];
const graph = (path: string): any[] => JSON.parse(headFor(path).find((t) => t.tag === "script")!.text!)["@graph"];
const node = (path: string, type: string) => graph(path).find((n) => n["@type"] === type);
const text = (html: string) => Object.assign(document.createElement("div"), { innerHTML: html }).textContent!;

beforeEach(() => {
  vi.stubGlobal("IntersectionObserver", class { observe() {} disconnect() {} });
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  window.scrollTo = () => undefined;
});
afterEach(() => vi.unstubAllGlobals());

describe("titles, descriptions and links between languages", () => {
  it("are unique and fit in a search result", () => {
    expect(SEO_PAGES).toHaveLength(16);
    for (const k of ["title", "description", "path"] as const) expect(new Set(SEO_PAGES.map((p) => p[k])).size).toBe(16);
    for (const p of SEO_PAGES) {
      expect(p.title.length, p.title).toBeLessThanOrEqual(60);
      expect(p.title, p.path).toMatch(/Gompilot/);
      expect(p.description.length, p.description).toBeGreaterThanOrEqual(70);
      expect(p.description.length, p.description).toBeLessThanOrEqual(160);
    }
  });
  it("prices in the text are the real ones", () => {
    for (const path of ["/pricing", "/es/pricing"])
      for (const s of [seoFor(path)!.title, seoFor(path)!.description]) for (const n of [planPrices.pro, planPrices.agency]) expect(s).toContain(`$${n}`);
  });
  it.each(each)("%s: canonical is itself and every language points back", (path, p) => {
    expect(attr(headFor(path), "rel", "canonical", "href")).toBe(SITE_URL + path);
    const alts = alternates(p);
    expect(alts.map((a) => a.lang)).toEqual(["en", "es", "x-default"]);
    expect(alts.map((a) => a.url)).toContain(SITE_URL + path);
    for (const a of alts) expect(alternates(seoFor(new URL(a.url).pathname)!)).toEqual(alts);
  });
  it.each(each)("%s: share image exists at the size it declares", (_path, p) => {
    const png = readFileSync(`public${new URL(p.image).pathname}`);
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
  });
  it("a trailing slash is the same page; anything else is not indexed", () => {
    expect(seoFor("/es/pricing/")!.path).toBe("/es/pricing");
    for (const path of ["/app", "/app/posts/4", "/admin", "/login", "/start", "/invite/abc", "/review/abc", "/nope", "/es/nope", "/product/x"]) {
      const h = headFor(path);
      expect(attr(h, "name", "robots"), path).toBe("noindex, nofollow");
      expect(h.some((t) => t.tag === "link" || t.tag === "script"), path).toBe(false);
      expect(attr(h, "property", "og:image"), path).toContain("/og/");
    }
    // The token never leaves in a tag.
    expect(headHtml("/review/secret-token")).not.toContain("secret-token");
  });
});

describe("structured data", () => {
  it.each(each)("%s: every reference resolves on the page", (path) => {
    const g = graph(path);
    const ids = new Set(g.map((n) => n["@id"]));
    const refs = JSON.stringify(g).match(/\{"@id":"[^"]+"\}/g)!;
    for (const r of refs) expect(ids).toContain(JSON.parse(r)["@id"]);
    expect(headHtml(path).match(/<\/script>/g)).toHaveLength(1);
  });
  it.each(["/", "/es", "/pricing", "/es/pricing"])("%s: prices are the real ones and every question is on the page", (path) => {
    expect(node(path, "SoftwareApplication").offers.map((o: any) => Number(o.price))).toEqual(Object.values(planPrices));
    const shown = text(render(path));
    for (const q of node(path, "FAQPage").mainEntity) {
      expect(shown).toContain(q.name);
      expect(shown).toContain(q.acceptedAnswer.text);
    }
  });
  it("invents no ratings", () => expect(SEO_PAGES.map((p) => headHtml(p.path)).join()).not.toMatch(/aggregateRating|"Review"/));
});

describe("built HTML", () => {
  it.each(each)("%s: has its content without JavaScript, and the browser takes it over unchanged", async (path, p) => {
    const html = render(path);
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
    expect(text(html).length).toBeGreaterThan(700);
    for (const other of SEO_PAGES.filter((o) => o.locale === p.locale)) expect(html, other.path).toContain(`href="${other.path}"`);
    window.history.pushState({}, "", path);
    const root = document.body.appendChild(document.createElement("div"));
    root.innerHTML = html;
    const h1 = root.querySelector("h1");
    const recovered = vi.fn();
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    let app: ReturnType<typeof hydrateRoot>;
    await act(async () => void (app = hydrateRoot(root, <BrowserRouter><SeoHead /><App /></BrowserRouter>, { onRecoverableError: recovered })));
    expect(errors.mock.calls.map((c) => c.slice(0, 2).join(" ")).filter((m) => /hydrat|did not match/i.test(m))).toEqual([]);
    expect(recovered).not.toHaveBeenCalled();
    expect(root.querySelector("h1")).toBe(h1);
    act(() => app.unmount());
    root.remove();
    window.history.pushState({}, "", "/");
  });
  it("someone who asked for less motion also matches", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
    const root = document.body.appendChild(document.createElement("div"));
    root.innerHTML = render("/");
    const recovered = vi.fn();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    let app: ReturnType<typeof hydrateRoot>;
    await act(async () => void (app = hydrateRoot(root, <BrowserRouter><SeoHead /><App /></BrowserRouter>, { onRecoverableError: recovered })));
    expect(recovered).not.toHaveBeenCalled();
    act(() => app.unmount());
    root.remove();
  });
});

describe("moving between pages", () => {
  it("replaces every tag, leaves no duplicates, and private pages lose the canonical", () => {
    let go: (to: string) => void;
    const Nav = () => ((go = useNavigate()), null);
    mount(<MemoryRouter initialEntries={["/pricing"]}><SeoHead /><Nav /></MemoryRouter>);
    expect(document.title).toBe(seoFor("/pricing")!.title);
    act(() => go("/es/agencies"));
    expect(document.title).toBe(seoFor("/es/agencies")!.title);
    expect(document.documentElement.lang).toBe("es-MX");
    expect(document.querySelectorAll('link[rel="canonical"]')).toHaveLength(1);
    expect(document.querySelectorAll('meta[property="og:title"]')).toHaveLength(1);
    act(() => go("/login"));
    expect(document.title).toBe("Gompilot");
    expect(document.querySelector('link[rel="canonical"]')).toBeNull();
    expect(document.querySelector('meta[name="robots"]')!.getAttribute("content")).toBe("noindex, nofollow");
  });
  it("gives the same head as the built HTML", () => {
    for (const { path } of SEO_PAGES) {
      applySeo(path);
      const built = document.implementation.createHTMLDocument();
      built.head.innerHTML = headHtml(path);
      const list = (d: Document) => [...d.head.querySelectorAll("[data-seo]")].map((e) => e.outerHTML);
      expect(list(document)).toEqual(list(built));
    }
  });
});

describe("sitemap, robots, icons and routing", () => {
  type Route = { src: string; dest?: string; status?: number; continue?: boolean; has?: { value: string }[]; headers?: Record<string, string> };
  const routes = vercel.routes as Route[];
  const to = (url: string) => {
    const r = routes.find((x) => !x.continue && new RegExp(`^${x.src}$`).test(url))!;
    return { ...r, file: url.replace(new RegExp(`^${r.src}$`), r.dest!) };
  };
  it("the sitemap lists exactly the public pages", () => {
    const doc = new DOMParser().parseFromString(sitemapXml(), "application/xml");
    expect(doc.querySelector("parsererror")).toBeNull();
    expect([...doc.getElementsByTagName("loc")].map((l) => l.textContent)).toEqual(SEO_PAGES.map((p) => SITE_URL + p.path));
    expect(robotsTxt()).toContain(`Sitemap: ${SITE_URL}/sitemap.xml`);
  });
  it.each(each)("%s is served from its own file, with and without a trailing slash", (path) => {
    for (const url of [path, path.replace(/\/?$/, "/")]) {
      expect(to(url).file, url).toBe(`${path === "/" ? "" : path}/index.html`);
      expect(to(url).headers?.["X-Robots-Tag"], url).toBeUndefined();
    }
  });
  it("private pages get the shell, unknown ones a real 404 in their language", () => {
    for (const u of ["/app", "/app/posts/4", "/admin/tenants", "/login", "/start", "/signup", "/es/login", "/es/signup", "/invite/a", "/review/a"]) expect([to(u).file, to(u).headers!["X-Robots-Tag"]], u).toEqual(["/app.html", "noindex, nofollow"]);
    for (const [u, f] of [["/nope", "/404.html"], ["/es/nope", "/es/404.html"], ["/esnope", "/404.html"], ["/index.html", "/404.html"]]) expect([to(u).file, to(u).status], u).toEqual([f, 404]);
    for (const u of ["/robots.txt", "/sitemap.xml", "/og/en-home.png", "/site.webmanifest"]) expect(to(u).file).toBe(u);
  });
  it("only the vercel.app copies of the site are kept out of search", () => {
    const re = new RegExp(`^${routes.find((r) => r.has)!.has![0].value}$`);
    expect(["gompilot.vercel.app", "gompilot.com", "www.gompilot.com"].map((h) => re.test(h))).toEqual([true, false, false]);
  });
  it("every icon in the page and the manifest exists", () => {
    const files = [...readFileSync("index.html", "utf8").matchAll(/(?:rel="(?:icon|apple-touch-icon|manifest|preload)") href="([^"]+)"/g)].map((m) => m[1]);
    expect(files.length).toBeGreaterThan(5);
    for (const f of [...files, ...JSON.parse(manifest).icons.map((i: any) => i.src)]) expect(existsSync(`public${f}`), f).toBe(true);
  });
});
