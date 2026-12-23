# Gompilot design system

Cool paper canvas, teal brand, magenta and tangerine accents. Cabinet Grotesk for headings, Satoshi for everything else.
Tokens: `client/global.css` (HSL variables, exposed to Tailwind by `tailwind.config.ts`). Portal styles: `client/portal.css` (`--gp-*`, in `@layer components`, so utilities win).

## Tokens

| Token | Use |
|---|---|
| `--brand` / `--gp-brand` | primary actions, links, active states |
| `--tangerine` | accents, active tab, section rule |
| `--magenta` | AI and highlights |
| `--success`, `--gp-good-*` | published, active |
| `--gp-warn-*` | waiting for approval, reconnect |
| `--gp-bad-*` | failed, destructive |
| `--gp-sidebar` | portal sidebar gradient |

Never use raw palette classes (`text-emerald-500`). Statuses always go through `StatusBadge`.

## Layout

- **`PortalShell`** (groundwork port): dark sidebar with category headings. Workspace: overview, content, create, grow, setup. Command Center: overview, customers, operations, money, platform.
- **900 px and below**: top bar, bottom tab bar (4 + More), full menu as a bottom sheet.
- Page: `PageHeader` → stats → cards or grid.

## Components

- `client/components/kit.tsx`: `Brand`, `PageHeader`, `StatCard`, `StatusBadge`, `ErrorNote`, `EmptyState`, `Card`, `SearchBox`, `FilterSelect`, `Tabs`, `Field`, `Toast`, `UsageBar`
- `ServerGrid` + `ui/data-grid` (optimum-credit port): everything server-side; rows that open have a real button in the first cell; cards under 640 px through `mobileCard`
- `Modal`, `SideDrawer` (both keep the focus inside; a drawer with something typed ignores taps outside), `OtpCodeInput`, `OtpAuthCard`
- `Restored` + `lib/unsaved`: editors keep unsaved work in the tab and offer to discard it. A 409 `*Changed` error offers "Load the latest version"
- `useResource().fresh`: for anything people edit; never start a form from an old cached copy
- `components/social/*`: `MediaPicker`, `AiCaption`, `ReviewBox`, account and phone previews
- `studio/*`: design document (pure functions in `doc.ts`) and the Konva canvas. JPEG export, up to 1440 px

## Screens

- **Wizard**: one question per step, live phone preview, choices as cards, take-off animation at launch. The draft survives a closed tab.
- **Command Center overview**: hero with live totals, 14-day charts (CSS only), service lights (Meta, AI, storage, email, payments, publisher), refreshed every minute.
- **Calendar**: month, week, list. Dragging changes the day and keeps the time; the list has a button to pick a date (keyboard and phones). "Today" is the brand's.
- **Studio**: everything the canvas does by hand also has number fields (position, size, rotation).
- **Emails**: one layout (`renderEmail`), light and dark, EN and ES. Preview in Command Center → Email gallery.

## Search and sharing
- Share images: `public/og/{en,es}-{page}.png`, 1200×630, light background, logo, page name, the page's own headline, the four steps. Drawn by `npm run seo:images`; legal and private pages use the home one
- Icons from the same logo: `favicon.ico` (48), `favicon.svg`, `apple-touch-icon.png` (180, full square), `icon-192`, `icon-512`, `icon-maskable-512`
- Sections fade in with JavaScript but are visible without it. 404 pages exist in both languages

## Mobile

Inputs at least 44 px tall with 16 px text. No sideways page scroll from 320 px: `npm run audit:mobile` checks every screen at 320, 390 and 1366 px.
Wide content scrolls inside its own box (`.table-scroll`).

## Words

Plain sentences, no em dashes, no jargon. Errors say what happened and what to do. Everything in English and Spanish.
