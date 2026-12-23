/**
 * Last build step. Writes to dist/:
 *  - <page>/index.html, es/<page>/index.html  real HTML with its own <head>, for search engines and link previews
 *  - app.html                                 the portal shell (noindex)
 *  - 404.html, es/404.html                    served with HTTP 404 by vercel.json
 *  - sitemap.xml, robots.txt
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const DIST = path.resolve("dist");
const SSR = path.resolve("dist-ssr");
const mod = (await import(pathToFileURL(path.join(SSR, "entry-server.js")).href)) as typeof import("../client/entry-server");

const template = readFileSync(path.join(DIST, "index.html"), "utf8");
const HEAD = /<!--seo:start-->[\s\S]*?<!--seo:end-->/;
const ROOT = '<div id="root"></div>';
if (!HEAD.test(template) || !template.includes(ROOT) || !template.includes('<html lang="en">')) throw new Error("index.html is missing the markers the prerender fills in");

// Replacer functions: a "$" in the text (prices) must not be read as a pattern.
const build = (url: string, lang: string, root: string) =>
  template.replace('<html lang="en">', () => `<html lang="${lang}">`).replace(HEAD, () => mod.headHtml(url)).replace(ROOT, () => root);
const write = (rel: string, content: string) => {
  const file = path.join(DIST, rel);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, content);
};

write("app.html", build("/app", "en", ROOT));
write("404.html", build("/404", "en", `<div id="root">${mod.render("/404")}</div>`));
write("es/404.html", build("/es/404", "es-MX", `<div id="root">${mod.render("/es/404")}</div>`));
for (const p of mod.SEO_PAGES) {
  const html = mod.render(p.path);
  if ((html.match(/<h1[\s>]/g) ?? []).length !== 1) throw new Error(`${p.path}: expected exactly one <h1>`);
  if (!existsSync(path.join(DIST, new URL(p.image).pathname))) throw new Error(`${p.path}: missing ${p.image} (npm run seo:images)`);
  // data-path: the browser takes over this HTML only on the URL it was built for.
  write(path.join(p.path, "index.html"), build(p.path, mod.htmlLang(p.locale), `<div id="root" data-path="${p.path}">${html}</div>`));
}
write("sitemap.xml", mod.sitemapXml());
write("robots.txt", mod.robotsTxt());
rmSync(SSR, { recursive: true, force: true });
console.log(`✅ ${mod.SEO_PAGES.length} public pages, portal shell, 404s, sitemap.xml and robots.txt`);
