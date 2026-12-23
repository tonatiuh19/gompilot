/**
 * Draws the share images (public/og) and the icons from the logo. Run it after changing a page title or the logo, and commit
 * the result: the build only checks that they exist.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import { en } from "../client/locales/en/index.ts";
import { es } from "../client/locales/es/index.ts";

const font = (f: string) => `url(data:font/woff2;base64,${readFileSync(`public/fonts/${f}.woff2`).toString("base64")})`;
const mark = (size: number, radius = 10) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 32 32"><rect width="32" height="32" rx="${radius}" fill="#08818c"/><path d="M24 8 7 14.5l7 3 3 7z" fill="#070812"/></svg>`;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

const browser = await chromium.launch();
const page = await browser.newPage();
const shot = async (width: number, height: number, html: string, path?: string, omitBackground = false) => {
  await page.setViewportSize({ width, height });
  await page.setContent(`<style>*{margin:0;box-sizing:border-box}svg{display:block}</style>${html}`);
  await page.evaluate(() => document.fonts.ready);
  return page.screenshot({ path, omitBackground });
};

mkdirSync("public/og", { recursive: true });
for (const [lang, t] of Object.entries({ en, es })) {
  const cards = {
    home: { tag: "Facebook + Instagram", title: `${t.hero.titleStart} <b>${t.hero.titleAccent}</b>` },
    ...Object.fromEntries((["product", "studio", "agencies", "pricing"] as const).map((k) => [k, { tag: t.pages[k].eyebrow, title: esc(t.pages[k].title) }])),
  };
  for (const [key, c] of Object.entries(cards)) {
    await shot(
      1200,
      630,
      `<style>
@font-face{font-family:C;src:${font("cabinet-grotesk-800")};font-weight:800}
@font-face{font-family:S;src:${font("satoshi-700")};font-weight:700}
body{width:1200px;height:630px;padding:64px 72px;display:flex;flex-direction:column;justify-content:space-between;font-family:S;font-weight:700;color:#11132c;background:radial-gradient(620px 520px at 100% 0,#08818c2e,transparent 70%),radial-gradient(560px 460px at 78% 110%,#f9730f2b,transparent 70%),#f9f9fc}
header,footer{display:flex;align-items:center;gap:18px}header span{font:800 44px C;letter-spacing:-.02em;color:#0c8997}
em{margin-left:auto;font-style:normal;font-size:24px;padding:12px 24px;border-radius:99px;background:#fff;border:1px solid #d9dae6}
h1{font:800 ${c.title.length > 60 ? 74 : 86}px/1 C;letter-spacing:-.025em;text-wrap:balance;max-width:1040px}h1 b{color:#0c8997}
footer{font-size:26px}footer i{font-style:normal;color:#50526b}footer strong{margin-left:auto}
</style><header>${mark(68)}<span>Gompilot</span><em>${c.tag}</em></header><h1>${c.title}</h1><footer><i>${t.hero.live.join(" → ")}</i><strong>gompilot.com</strong></footer>`,
      `public/og/${lang}-${key}.png`,
    );
  }
}

await shot(180, 180, mark(180, 0), "public/apple-touch-icon.png");
await shot(192, 192, mark(192), "public/icon-192.png", true);
await shot(512, 512, mark(512), "public/icon-512.png", true);
// Android crops these to its own shape: full square, logo inside the safe circle.
await shot(512, 512, `<body style="background:#08818c;padding:56px">${mark(400)}</body>`, "public/icon-maskable-512.png");
// An .ico is a small directory in front of a PNG.
const png = await shot(48, 48, mark(48), undefined, true);
const head = Buffer.alloc(22);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(1, 4);
head.writeUInt8(48, 6);
head.writeUInt8(48, 7);
head.writeUInt16LE(1, 10);
head.writeUInt16LE(32, 12);
head.writeUInt32LE(png.length, 14);
head.writeUInt32LE(22, 18);
writeFileSync("public/favicon.ico", Buffer.concat([head, png]));
await browser.close();
console.log("✅ Share images and icons in public/");
