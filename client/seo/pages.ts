/**
 * SEO source of truth for the public pages. The build writes it into real HTML (scripts/prerender.ts) and <SeoHead>
 * applies the same tags when moving between pages. Texts live in `meta` in client/locales/{en,es}.
 * English and Spanish are both indexed, each on its own URL. Everything not listed here is `noindex`.
 */
import { LEGAL_EMAIL, LEGAL_UPDATED } from "@/content/legal";
import { planIds, planPrices } from "@/lib/plans";
import { en, type Copy } from "@/locales/en";
import { es } from "@/locales/es";

export const SITE_URL = "https://gompilot.com";
export const SITE_NAME = "Gompilot";
/** Served by the portal, never indexed. */
export const PORTAL = /^\/(login|start|invite|review|app|admin)(\/|$)/;

export const LOCALES = ["en", "es"] as const;
export type Locale = (typeof LOCALES)[number];
const copy: Record<Locale, Copy> = { en, es };
export const htmlLang = (l: Locale) => (l === "es" ? "es-MX" : "en");

/** `image`: has its own share image in public/og (npm run seo:images). `updated`: only where the date is real. */
export const PAGES = [
  { key: "home", path: "/", image: true },
  { key: "product", path: "/product", image: true },
  { key: "studio", path: "/studio", image: true },
  { key: "agencies", path: "/agencies", image: true },
  { key: "pricing", path: "/pricing", image: true },
  { key: "privacy", path: "/privacy", image: false, updated: LEGAL_UPDATED },
  { key: "terms", path: "/terms", image: false, updated: LEGAL_UPDATED },
  { key: "dataDeletion", path: "/data-deletion", image: false, updated: LEGAL_UPDATED },
] as const;
export type PageKey = (typeof PAGES)[number]["key"];

export interface SeoPage {
  key: PageKey;
  locale: Locale;
  /** Path on the site, with /es for Spanish. */
  path: string;
  title: string;
  description: string;
  image: string;
  updated?: string;
}

export const localePath = (l: Locale, path: string) => (l === "en" ? path : path === "/" ? "/es" : `/es${path}`);
export const imagePath = (l: Locale, key: PageKey) => `/og/${l}-${key}.png`;

export const SEO_PAGES: SeoPage[] = LOCALES.flatMap((locale) =>
  PAGES.map((p) => ({
    key: p.key,
    locale,
    path: localePath(locale, p.path),
    ...copy[locale].meta[p.key],
    image: SITE_URL + imagePath(locale, p.image ? p.key : "home"),
    updated: "updated" in p ? p.updated : undefined,
  })),
);

export const seoFor = (pathname: string) => {
  const path = pathname.replace(/\/+$/, "") || "/";
  return SEO_PAGES.find((p) => p.path === path);
};
export const localeOf = (pathname: string): Locale => (/^\/es(\/|$)/.test(pathname) ? "es" : "en");

/** Every language of a page, itself included, plus the default for other languages. */
export const alternates = (page: SeoPage) => {
  const path = PAGES.find((p) => p.key === page.key)!.path;
  return [...LOCALES.map((l) => ({ lang: l as string, url: SITE_URL + localePath(l, path) })), { lang: "x-default", url: SITE_URL + path }];
};

function jsonLd(page: SeoPage) {
  const t = copy[page.locale];
  const url = SITE_URL + page.path;
  const home = SITE_URL + localePath(page.locale, "/");
  const lang = htmlLang(page.locale);
  const org = { "@id": `${SITE_URL}/#organization` };
  const breadcrumb = page.key !== "home" && {
    "@type": "BreadcrumbList",
    "@id": `${url}#breadcrumb`,
    itemListElement: [
      { "@type": "ListItem", position: 1, name: SITE_NAME, item: home },
      { "@type": "ListItem", position: 2, name: page.title.split(" | ")[0], item: url },
    ],
  };
  const app = (page.key === "home" || page.key === "pricing") && {
    "@type": "SoftwareApplication",
    "@id": `${SITE_URL}/#app`,
    name: SITE_NAME,
    url: home,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    description: t.meta.home.description,
    inLanguage: lang,
    publisher: org,
    offers: planIds.map((id) => {
      const price = planPrices[id].toFixed(2);
      return {
        "@type": "Offer",
        name: t.pages.pricing.plans[id].name,
        description: t.pages.pricing.plans[id].body,
        url: SITE_URL + localePath(page.locale, "/pricing"),
        price,
        priceCurrency: "USD",
        ...(planPrices[id] ? { priceSpecification: { "@type": "UnitPriceSpecification", price, priceCurrency: "USD", billingDuration: 1, unitCode: "MON" } } : {}),
      };
    }),
  };
  // Only questions people can read on that same page.
  const questions = page.key === "home" ? t.landing.faq.items : page.key === "pricing" ? t.pages.pricing.faq : null;
  const faq = questions && {
    "@type": "FAQPage",
    "@id": `${url}#faq`,
    inLanguage: lang,
    mainEntity: questions.map((x) => ({ "@type": "Question", name: x.q, acceptedAnswer: { "@type": "Answer", text: x.a } })),
  };
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        ...org,
        name: SITE_NAME,
        url: `${SITE_URL}/`,
        logo: { "@type": "ImageObject", url: `${SITE_URL}/icon-512.png`, width: 512, height: 512 },
        email: LEGAL_EMAIL,
        parentOrganization: { "@type": "Organization", name: "Disrupting Labs" },
      },
      { "@type": "WebSite", "@id": `${SITE_URL}/#website`, name: SITE_NAME, url: `${SITE_URL}/`, inLanguage: LOCALES.map(htmlLang), publisher: org },
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: page.title,
        description: page.description,
        inLanguage: lang,
        isPartOf: { "@id": `${SITE_URL}/#website` },
        primaryImageOfPage: { "@type": "ImageObject", url: page.image },
        ...(page.updated ? { dateModified: page.updated } : {}),
        ...(breadcrumb ? { breadcrumb: { "@id": breadcrumb["@id"] } } : {}),
      },
      breadcrumb,
      app,
      faq,
    ].filter(Boolean),
  };
}

export interface HeadTag {
  tag: "title" | "meta" | "link" | "script";
  attrs: Record<string, string>;
  text?: string;
}

/** The managed part of <head> for a URL: a public page, or a private / unknown one. */
export function headFor(pathname: string): HeadTag[] {
  const page = seoFor(pathname);
  const locale = page?.locale ?? localeOf(pathname);
  const m = copy[locale].meta;
  const title = page?.title ?? (PORTAL.test(pathname) ? SITE_NAME : m.notFound);
  const image = page?.image ?? SITE_URL + imagePath(locale, "home");
  const meta = (name: string, content: string): HeadTag => ({ tag: "meta", attrs: { name, content } });
  const og = (property: string, content: string): HeadTag => ({ tag: "meta", attrs: { property, content } });
  const link = (attrs: Record<string, string>): HeadTag => ({ tag: "link", attrs });
  return [
    { tag: "title", attrs: {}, text: title },
    meta("robots", page ? "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" : "noindex, nofollow"),
    ...(page
      ? [
          meta("description", page.description),
          link({ rel: "canonical", href: SITE_URL + page.path }),
          ...alternates(page).map((a) => link({ rel: "alternate", hreflang: a.lang, href: a.url })),
          og("og:url", SITE_URL + page.path),
          og("og:description", page.description),
          og("og:locale", locale === "es" ? "es_MX" : "en_US"),
          og("og:locale:alternate", locale === "es" ? "en_US" : "es_MX"),
          meta("twitter:description", page.description),
        ]
      : []),
    // Private pages keep these: invitation and review links are shared in chats.
    og("og:site_name", SITE_NAME),
    og("og:type", "website"),
    og("og:title", title),
    og("og:image", image),
    og("og:image:type", "image/png"),
    og("og:image:width", "1200"),
    og("og:image:height", "630"),
    og("og:image:alt", m.imageAlt),
    meta("twitter:card", "summary_large_image"),
    meta("twitter:title", title),
    meta("twitter:image", image),
    meta("twitter:image:alt", m.imageAlt),
    ...(page ? [{ tag: "script", attrs: { type: "application/ld+json" }, text: JSON.stringify(jsonLd(page)).replace(/</g, "\\u003c") } as HeadTag] : []),
  ];
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
/** The same tags as HTML, for the build. `data-seo` marks what <SeoHead> replaces. */
export const headHtml = (pathname: string) =>
  headFor(pathname)
    .map(({ tag, attrs, text }) => {
      const a = Object.entries(attrs).map(([k, v]) => ` ${k}="${esc(v)}"`).join("");
      if (tag === "title") return `<title>${esc(text!)}</title>`;
      return tag === "script" ? `<script data-seo${a}>${text}</script>` : `<${tag} data-seo${a} />`;
    })
    .join("\n    ");

export const sitemapXml = () =>
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${SEO_PAGES.map((p) => `  <url>
    <loc>${SITE_URL + p.path}</loc>
${p.updated ? `    <lastmod>${p.updated}</lastmod>\n` : ""}${alternates(p).map((a) => `    <xhtml:link rel="alternate" hreflang="${a.lang}" href="${a.url}" />`).join("\n")}
  </url>`).join("\n")}
</urlset>
`;

/** Private pages stay crawlable on purpose: Google can only obey their `noindex` if it may fetch them. */
export const robotsTxt = () => `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${SITE_URL}/sitemap.xml\n`;
