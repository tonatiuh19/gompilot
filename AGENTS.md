# Gompilot: agent instructions

Gompilot is an AI copilot for social media: create, approve, schedule and publish to Facebook and Instagram, for creators, businesses and
agencies. Same architecture as groundwork / optimum-credit / quicksanta: Vite + React 18 SPA, one inline Express function on Vercel,
TiDB Cloud, Resend, Redux Toolkit, i18next (EN/ES), Tailwind 4, Vitest. **npm only.** Purpose and phases: `gomez-framework/docs/social-module-port.md`.

## Rules (detail in `.cursor/rules/*.mdc`)

- **npm only**, never pnpm or yarn
- **Schema first**: check `database/schema.sql`; change it through `database/migrations/YYYYMMDD_HHMMSS_x.sql` + `npm run db:migrate`, then sync `schema.sql`
- **Multi-tenant**: every `/api/app/*` query is scoped by `requireTenant()` and `brandScope()`, never by ids from the body
- **All runtime API logic inline in `api/index.ts`**; only `import type` from `shared/` (`npm run check:api-inline`)
- **API change → `api/swagger.yaml`** (`npm run swagger`). **UI change → `DESIGN_SYSTEM.md`**
- **All data fetching in Redux slices**; pages use `useResource` / `useSend`; every list is a `ServerGrid`
- **EN and ES for every string**: portal `client/locales/portal/{en,es}.json`; marketing site `client/lib/i18n.ts`. No em dashes joining sentences
- **SEO**: a public page = an entry in `PAGES` (`client/seo/pages.ts`) + `meta` in both marketing locales + its route in `client/App.tsx` and `vercel.json`. The build turns it into real HTML (`scripts/prerender.ts`)
- **Mobile**: works from 320 px with no sideways page scroll
- **Passwordless only** (email code). **Tests never send email or touch the network**
- **Lazy routes** always through `lazy(lazyImport(() => import(…)))`, or tabs opened before a deploy break
- Finish with the review gate in `deep-review.mdc`

## Roles

| Scope | Role | Can |
|---|---|---|
| Platform (`/admin`) | `owner` | everything, incl. platform roles, plans and settings. First: Alex Gomez, alex@disruptinglabs.com (seeded by the migration) |
| Platform | `admin` | workspaces, credits, users, waitlist, retries, money, audit. Not platform roles, plans or settings |
| Platform | `support` | read workspaces, users, publishing and emails |
| Platform | `finance` | read workspaces, AI usage and payments |
| Workspace (`/app`) | `owner` | everything, incl. billing |
| Workspace | `admin` | everything except billing |
| Workspace | `editor` | create content; needs approval when the brand requires it |
| Workspace | `viewer` | read |
| Workspace | `client` | see and approve posts of their brands. Doesn't use a seat |

Matrix: `PLATFORM_PERMS` / `TENANT_PERMS` in `shared/api.ts`, mirrored in `api/index.ts` (drift test `api/permissions.test.ts`).

## Main flows

1. **Wizard** `/start`: type → brand → voice → schedule → team → account (code) → launch (`POST /api/wizard/launch`, one transaction). The draft lives in localStorage and, once signed in, in `wizard_drafts`. `signup_mode = waitlist` (Command Center → Settings) turns it into a waitlist form; approved emails and invited people still get in.
2. **Connect** `/app/accounts`: Meta OAuth → `meta_connections` (sealed, short-lived) → the user picks accounts → page tokens sealed with AES-256-GCM (`SOCIAL_KEYS_JSON`).
3. **Post**: draft → pending_approval → scheduled → publishing → published / partially_failed / failed. Clients approve in `/app` or through an expiring `/review/:token` link, which only someone who can approve may create. Posts and designs carry a `revision`: a save or approval on an older one is a 409.
4. **Publisher** (`/api/cron/social-publish`, every minute): one target per (post, account), claimed with `locked_until`, backoff on temporary errors. A send that may have gone through is never repeated: it fails with "may already be live" for a person to check.
5. **AI**: Claude for text (brand kit as context), fal.ai queue for images, background removal, upscale and video. Credits: monthly first, then extra; refunded on failure.
6. **Insights and comments** (`/api/cron/social-sync`): only with `META_EXTENDED_SCOPES=1`, after Meta's review.
7. **Billing**: Stripe Checkout + Customer Portal. Stripe is the source of truth, mirrored by the webhook and `/api/app/billing/sync`. `enterprise` is assigned by hand and never overwritten by Stripe. Price ids live in `plans.stripe_price_id` (`npm run stripe:setup`). The Stripe account is shared with other apps: unknown customers are ignored.
8. **MCP** `/api/mcp`: workspace API tokens (`gp_…`), same permissions as the workspace.

## Easy to break

- Inside `db.tx`, query only through `tx`: a second pool connection there can hang the server. Transactions are READ COMMITTED so limit checks see what a parallel request just wrote
- Links in workspace emails go through `appLink()` (`?tenant=`), or people in several workspaces land in the wrong one
- The first render of a public page must match the built HTML: read `window`, the date or the time zone only in an effect. `client/seo/seo.spec.tsx` catches it
- IP addresses are stored only as `ipHash(req)`
- A result that failed or is unknown is never shown as success

## Commands

```bash
npm run dev                # http://localhost:8080 (RESEND_API_KEY= npm run dev → no email)
npm test                   # unit + ui, mocked, seconds
npm run test:integration   # real TiDB, about 2 min
npm run audit:mobile       # real browser at 320/390/1366 px; needs the dev server
npm run typecheck && npm run check:api-inline && npm run build
npm run db:migrate
npm run seo:images         # share images + icons; after changing a marketing title or the logo, then commit
npm run stripe:setup       # dry run; -- --apply to write
npm run deploy:prod        # git gate → checks → mocked tests → env check → version → vercel --prod → tag. -- --full adds integration
```
