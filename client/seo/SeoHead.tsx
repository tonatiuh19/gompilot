/** Keeps <head> right when moving between pages without a reload. Same tags as the built HTML (`headFor`). */
import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { headFor, htmlLang, localeOf, PORTAL } from "./pages";

export function applySeo(pathname: string) {
  document.head.querySelectorAll("[data-seo]").forEach((el) => el.remove());
  for (const { tag, attrs, text } of headFor(pathname)) {
    if (tag === "title") {
      document.title = text!;
      continue;
    }
    const el = document.createElement(tag);
    el.dataset.seo = "";
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (text) el.textContent = text;
    document.head.appendChild(el);
  }
  // The portal follows the person's own language (client/i18n.ts).
  if (!PORTAL.test(pathname)) document.documentElement.lang = htmlLang(localeOf(pathname));
}

export default function SeoHead() {
  const { pathname } = useLocation();
  useEffect(() => applySeo(pathname), [pathname]);
  return null;
}
