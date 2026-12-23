/** Build-time renderer for the public pages (scripts/prerender.ts). They only depend on the URL, so no data is needed. */
import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server";
import { App } from "./App";

export { headHtml, htmlLang, robotsTxt, SEO_PAGES, sitemapXml } from "./seo/pages";

// <SeoHead> renders nothing; the empty spot it leaves is the same on both sides.
export const render = (url: string) =>
  renderToString(
    <StaticRouter location={url}>
      <App />
    </StaticRouter>,
  );
