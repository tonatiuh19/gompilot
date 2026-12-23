/**
 * Opens every screen once and checks it at 320, 390 and 1366 px: no sideways page scroll, no crash, no error note.
 * Screenshots go to test-results/shots. Needs the dev server; fixtures are removed at the end.
 */
import { expect, test, type Page } from "@playwright/test";
import { SHOTS, cleanup, makeUser, makeWorkspace, signInAs } from "./helpers";

test.afterAll(cleanup);
test.beforeEach(({ page }) => {
  page.on("pageerror", (e) => expect.soft(e.message, `crash on ${page.url()}`).toBe(""));
});

async function audit(page: Page, name: string) {
  await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => undefined);
  await expect(page.getByText("Loading", { exact: true })).toHaveCount(0, { timeout: 15_000 });
  await expect.soft(page.locator("[role=alert]:visible"), `${name}: shows an error`).toHaveCount(0);
  for (const width of [1366, 390, 320]) {
    await page.setViewportSize({ width, height: width > 900 ? 860 : 800 });
    await page.waitForTimeout(250);
    const r = await page.evaluate(() => {
      const doc = document.documentElement;
      const wide = [...document.querySelectorAll<HTMLElement>("body *")]
        .filter((el) => {
          const b = el.getBoundingClientRect();
          if (b.width === 0 || b.right <= doc.clientWidth + 1 || getComputedStyle(el).position === "fixed") return false;
          for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) if (!p.matches("#root, [class*=portal-shell], .portal-main, .portal-page") && /auto|scroll|hidden|clip/.test(getComputedStyle(p).overflowX) && p.getBoundingClientRect().right <= doc.clientWidth + 1) return false;
          return true;
        })
        .slice(0, 4)
        .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).split(" ").slice(0, 3).join(".")} → ${Math.round(el.getBoundingClientRect().right)}`);
      return { scroll: doc.scrollWidth - doc.clientWidth, wide };
    });
    expect.soft(r.scroll, `${name} at ${width}px scrolls sideways: ${r.wide.join(" | ")}`).toBeLessThanOrEqual(1);
    expect.soft(r.wide, `${name} at ${width}px has cut-off elements`).toEqual([]);
    if (width !== 320) await page.screenshot({ path: `${SHOTS}/${width}-${name}.png`, fullPage: width < 900 });
  }
  await page.setViewportSize({ width: 390, height: 844 });
}

test("public pages and the wizard", async ({ page, context }) => {
  for (const [name, path] of [["landing", "/"], ["landing-es", "/es"], ["login", "/login"], ["privacy", "/privacy"], ["deletion", "/data-deletion"], ["missing", "/nothing-here"]]) {
    await page.goto(path);
    await audit(page, name);
  }
  await signInAs(context, await makeUser("wizard"));
  await page.goto("/start");
  const next = () => page.getByRole("button", { name: /Continue|Skip for now/ }).click();
  await page.getByRole("radio", { name: /Agency/ }).click();
  await audit(page, "wizard-1-type");
  await next();
  await page.getByLabel("Your agency's name").fill("Norte");
  await page.getByLabel("Your first client's brand").fill("Café Nube");
  await audit(page, "wizard-2-brand");
  await next();
  await page.getByRole("radio", { name: "Playful" }).click();
  await audit(page, "wizard-3-voice");
  await next();
  await audit(page, "wizard-4-schedule");
  await next();
  await audit(page, "wizard-5-team");
  await next();
  await audit(page, "wizard-6-launch");
  await page.getByRole("button", { name: "Launch my workspace" }).click();
  await expect(page.getByRole("heading", { name: /^Hi/ })).toBeVisible({ timeout: 30_000 });
  await audit(page, "first-dashboard");
});

const APP: Array<[string, string]> = [
  ["app-dashboard", "/app"], ["app-calendar", "/app/calendar"], ["app-posts", "/app/posts"], ["app-composer", "/app/posts/new"], ["app-post", "/app/posts/:post"], ["app-approvals", "/app/approvals"], ["app-ai", "/app/ai"],
  ["app-plans", "/app/plans"], ["app-studio", "/app/studio"], ["app-studio-editor", "/app/studio/new?template=headline"], ["app-media", "/app/media"], ["app-inbox", "/app/inbox"], ["app-insights", "/app/insights"], ["app-accounts", "/app/accounts"],
  ["app-brands", "/app/brands"], ["app-team", "/app/team"], ["app-billing", "/app/billing"], ["app-tokens", "/app/tokens"], ["app-settings", "/app/settings"], ["app-notifications", "/app/notifications"], ["app-profile", "/app/profile"], ["review", "/review/:token"],
];
for (const part of [0, 1, 2]) {
  test(`workspace ${part + 1}/3`, async ({ page, context }) => {
    test.setTimeout(240_000);
    const u = await makeUser(`owner${part}`);
    const w = await makeWorkspace(u.id);
    await signInAs(context, u);
    for (const [name, path] of APP.filter((_, i) => i % 3 === part)) {
      await page.goto(path.replace(":post", String(w.scheduled)).replace(":token", w.reviewToken));
      await audit(page, name);
    }
  });
}

test("Command Center", async ({ page, context }) => {
  test.setTimeout(240_000);
  const u = await makeUser("platform", "owner");
  const w = await makeWorkspace(u.id);
  await signInAs(context, u);
  for (const [name, path] of [
    ["admin-overview", "/admin"], ["admin-tenants", "/admin/tenants"], ["admin-tenant", `/admin/tenants?open=${w.tenant}`], ["admin-users", "/admin/users"], ["admin-waitlist", "/admin/waitlist"], ["admin-publishing", "/admin/publishing"],
    ["admin-ai", "/admin/ai"], ["admin-emails", "/admin/emails"], ["admin-audit", "/admin/audit"], ["admin-payments", "/admin/payments"], ["admin-plans", "/admin/plans"], ["admin-gallery", "/admin/email-gallery"], ["admin-settings", "/admin/settings"],
  ]) {
    await page.goto(path);
    await audit(page, name);
  }
  await page.goto("/admin");
  await page.getByRole("button", { name: /more/i }).click();
  await audit(page, "admin-menu-sheet");
});

test("moves a post with the keyboard, and keeps unsaved work after a reload", async ({ page, context }) => {
  test.setTimeout(120_000);
  const u = await makeUser("keys");
  const w = await makeWorkspace(u.id);
  await signInAs(context, u);
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/app/calendar");
  await page.getByRole("radio", { name: "List" }).click();
  await page.getByRole("button", { name: /Change the date of/ }).first().focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await audit(page, "calendar-move");
  await page.keyboard.press("Escape");
  await page.goto(`/app/posts/${w.scheduled}`);
  await page.getByLabel("Caption").fill("Not saved yet");
  await page.reload();
  await expect(page.getByText("We kept your unsaved changes.")).toBeVisible();
  await expect(page.getByLabel("Caption")).toHaveValue("Not saved yet");
  await audit(page, "composer-restored");
  await page.getByRole("button", { name: "Discard them" }).click();
  await expect(page.getByLabel("Caption")).not.toHaveValue("Not saved yet");
});
