/** Work is never lost or overwritten, data never crosses workspaces, and failures are never shown as success. */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PortalRoutes } from "@/portal/PortalApp";
import { fromZoned } from "@/lib/time";
import { readUnsaved } from "@/lib/unsaved";
import { safeNext } from "@/pages/public/Login";
import { logout, sessionExpired } from "@/store/slices/authSlice";
import { DRAFT_KEY } from "@/store/slices/wizardSlice";
import { API } from "./fixtures";
import { account, as, brand, fail, grid, mockApi, post, renderApp, user } from "./render";

vi.mock("@/studio/Canvas", () => ({ default: ({ stageRef }: any) => ((stageRef.current = {}), (<div data-testid="canvas" />)), exportJpeg: async () => new File(["x"], "d.jpg", { type: "image/jpeg" }) }));

const slow = { timeout: 5000 };
const last = (calls: any[], m: string) => calls.filter((c) => c.method === m).at(-1);
let u: ReturnType<typeof userEvent.setup>;
beforeEach(() => {
  u = userEvent.setup();
  sessionStorage.clear();
  localStorage.removeItem(DRAFT_KEY);
});
const open = (route: string, signedIn: any, routes: any = {}) => {
  const calls = mockApi({ ...routes, get: { ...API, ...routes.get } });
  return { calls, ...renderApp(<PortalRoutes />, { route, signedIn }) };
};
const two = (role: any = "owner") => {
  const m = as(role).memberships[0];
  return user({ memberships: [m, { ...m, tenant_id: 8, tenant_name: "Sur Studio" }] });
};

describe("composer", () => {
  const draft = (over = {}) => post({ status: "draft", revision: 4, ...over });
  it("opens the server's version, not an old copy, and says which version it edits", async () => {
    const { calls } = open("/app/posts/40", as("owner"), { get: { "/app/posts/40": { post: draft() } }, put: { "/app/posts/40": { post: draft({ revision: 5 }) } } });
    await u.type(await screen.findByLabelText("Caption", {}, slow), "!");
    await u.click(screen.getByRole("button", { name: "Save draft" }));
    await waitFor(() => expect(last(calls, "put").body).toMatchObject({ revision: 4, caption: "Cold brew is back!" }));
    expect(await screen.findByText(/saved/i)).toBeInTheDocument();
    expect(sessionStorage).toHaveLength(0);
  });
  it("someone else saved first: nothing is overwritten, and the latest can be loaded", async () => {
    let p = draft();
    open("/app/posts/40", as("owner"), { get: { "/app/posts/40": () => ({ post: p }) }, put: { "/app/posts/40": fail(409, "errors.postChanged") } });
    await u.type(await screen.findByLabelText("Caption", {}, slow), " mine");
    await u.click(screen.getByRole("button", { name: "Save draft" }));
    expect(await screen.findByText(/Someone changed this post/)).toBeInTheDocument();
    expect(screen.getByLabelText("Caption")).toHaveValue("Cold brew is back mine");
    p = draft({ revision: 5, caption: "Theirs" });
    await u.click(screen.getByRole("button", { name: "Load the latest version" }));
    await waitFor(() => expect(screen.getByLabelText("Caption")).toHaveValue("Theirs"));
  });
  it("leaving and coming back keeps what was typed; discarding brings the original", async () => {
    const get = { "/app/posts/40": { post: draft() } };
    const first = open("/app/posts/40", as("owner"), { get });
    await u.type(await screen.findByLabelText("Caption", {}, slow), " soon");
    first.unmount();
    open("/app/posts/40", as("owner"), { get });
    expect(await screen.findByText("We kept your unsaved changes.", {}, slow)).toBeInTheDocument();
    expect(screen.getByLabelText("Caption")).toHaveValue("Cold brew is back soon");
    await u.click(screen.getByRole("button", { name: "Discard them" }));
    expect(screen.getByLabelText("Caption")).toHaveValue("Cold brew is back");
    expect(screen.queryByText("We kept your unsaved changes.")).not.toBeInTheDocument();
  });
  it("an old unsaved copy never comes back over a newer version, nor to someone else", async () => {
    const save = (key: string, version: number) => sessionStorage.setItem(`gp_unsaved:${key}`, JSON.stringify({ version, value: { caption: "old" } }));
    save("1:7:post:40", 3);
    save("2:7:post:40", 4);
    open("/app/posts/40", as("owner"), { get: { "/app/posts/40": { post: draft() } } });
    expect(await screen.findByLabelText("Caption", {}, slow)).toHaveValue("Cold brew is back");
    expect(readUnsaved("1:7:post:40", 3)).toBeNull();
  });
  it("saves a post whose account was disconnected", async () => {
    const gone = { id: 71, account_id: 99, network: "facebook", account_name: "Old page", status: "canceled", permalink: null, last_error: "Account disconnected", attempts: 0, published_at: null };
    const { calls } = open("/app/posts/40", as("owner"), { get: { "/app/posts/40": { post: draft({ targets: [draft().targets[0], gone] }) } }, put: { "/app/posts/40": { post: draft({ revision: 5 }) } } });
    await screen.findByRole("button", { name: /@cafenube/ }, slow);
    await u.click(screen.getByRole("button", { name: "Save draft" }));
    await waitFor(() => expect(last(calls, "put").body.account_ids).toEqual([11]));
  });
  it("a link that no longer shows isn't sent", async () => {
    const media = [{ kind: "image", url: "https://blob/a.jpg", mime_type: "image/jpeg" }];
    const { calls } = open("/app/posts/40", as("owner"), { get: { "/app/posts/40": { post: draft({ link_url: "https://a.example", media }) } }, put: { "/app/posts/40": { post: draft({ revision: 5 }) } } });
    await screen.findByRole("button", { name: /@cafenube/ }, slow);
    await u.click(screen.getByRole("button", { name: "Save draft" }));
    await waitFor(() => expect(last(calls, "put").body.link_url).toBeNull());
  });
  it("improving a caption sends the caption, with what was typed as the instruction", async () => {
    const { calls } = open("/app/posts/40", as("owner"), { get: { "/app/posts/40": { post: draft() } }, post: { "/app/ai/text": { options: ["Better"] } } });
    await u.click(await screen.findByRole("radio", { name: /Improve/ }, slow));
    await u.type(screen.getByRole("textbox", { name: /What|change|about/i }), "shorter");
    await u.click(screen.getByRole("button", { name: /\(1 credit\)/ }));
    await waitFor(() => expect(last(calls, "post").body).toMatchObject({ brief: "Cold brew is back", instruction: "shorter" }));
  });
});

describe("studio", () => {
  const design = { id: 5, brand_id: 3, name: "Promo", format: "square", preview_url: null, revision: 2, updated_at: "2026-12-01T00:00:00.000Z", doc: { format: "square", background: "#ffffff", layers: [{ id: "a", type: "rect", x: 10, y: 20, width: 100, height: 50, rotation: 0, fill: "#000000", opacity: 1 }] } };
  const routes = { get: { "/app/designs/5": { design } } };
  it("moves and resizes with the keyboard, and saves the version it edits", async () => {
    const { calls } = open("/app/studio/5", as("editor"), { ...routes, put: { "/app/designs/5": fail(409, "errors.designChanged") } });
    await screen.findByTestId("canvas", {}, slow);
    await u.click(screen.getAllByRole("button", { name: /Rectangle/ }).at(-1)!);
    fireEvent.change(screen.getByLabelText("Left"), { target: { value: "42" } });
    fireEvent.change(screen.getByLabelText("Width"), { target: { value: "3" } }); // too small: ignored
    await u.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(last(calls, "put")).toBeTruthy());
    expect(last(calls, "put").body).toMatchObject({ revision: 2, doc: { layers: [expect.objectContaining({ x: 42, width: 100 })] } });
    expect(await screen.findByText(/Someone changed this design/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Load the latest version" })).toBeInTheDocument();
  });
});

describe("session and workspaces", () => {
  it("a server hiccup doesn't sign anyone out", async () => {
    let up = false;
    mockApi({ get: { ...API, "/auth/me": () => (up ? { user: as("owner") } : fail(500, "errors.server")) } });
    renderApp(<PortalRoutes />, { route: "/app" });
    expect(await screen.findByRole("alert", {}, slow)).toBeInTheDocument();
    expect(screen.queryByLabelText("Email")).not.toBeInTheDocument();
    up = true;
    await u.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: /Hi, Alex/ }, slow)).toBeInTheDocument();
  });
  it("signing in again returns to the same address, workspace included", async () => {
    expect(safeNext("/app/posts/4?tenant=8")).toBe("/app/posts/4?tenant=8");
    mockApi({ get: { "/auth/me": fail(401, "errors.unauthorized") } });
    renderApp(<PortalRoutes />, { route: "/app/posts/4?tenant=8" });
    expect(await screen.findByText("login-page", {}, slow)).toHaveAttribute("data-next", "/app/posts/4?tenant=8");
  });
  it("an email link opens the workspace it is about", async () => {
    const { calls, store } = open("/app/billing?tenant=8", two(), { post: { "/auth/switch-tenant": { active_tenant_id: 8 } } });
    expect(await screen.findByRole("heading", { name: "Billing" }, slow)).toBeInTheDocument();
    expect(store.getState().auth.user!.active_tenant_id).toBe(8);
    const order = calls.map((c) => c.url);
    expect(order.indexOf("/auth/switch-tenant")).toBeLessThan(order.indexOf("/app/billing"));
  });
  it("a link to a workspace that isn't yours just opens yours", async () => {
    const { calls } = open("/app/billing?tenant=99", two());
    expect(await screen.findByRole("heading", { name: "Billing" }, slow)).toBeInTheDocument();
    expect(calls.some((c) => c.method === "post")).toBe(false);
  });
  it("switching on the dashboard loads the other workspace's numbers", async () => {
    const { calls } = open("/app", two(), { post: { "/auth/switch-tenant": { active_tenant_id: 8 } } });
    await screen.findByRole("heading", { name: /Hi, Alex/ }, slow);
    const loads = () => calls.filter((c) => c.url === "/app/dashboard").length;
    await waitFor(() => expect(loads()).toBe(1));
    await u.selectOptions(screen.getAllByRole("combobox")[0], "8");
    await waitFor(() => expect(loads()).toBe(2));
    await waitFor(() => expect(screen.queryByText("Loading")).not.toBeInTheDocument());
  });
  it("an expired session clears data but keeps unfinished work; logging out clears both", async () => {
    const { store } = open("/app", as("owner"), { post: { "/auth/logout": { ok: true } } });
    await waitFor(() => expect(Object.keys(store.getState().resource)).not.toHaveLength(0));
    sessionStorage.setItem("gp_unsaved:1:7:post:40", JSON.stringify({ version: 4, value: {} }));
    localStorage.setItem(DRAFT_KEY, "{}");
    store.dispatch(sessionExpired());
    expect(store.getState().resource).toEqual({});
    expect([sessionStorage.length, localStorage.getItem(DRAFT_KEY)]).toEqual([1, "{}"]);
    await store.dispatch(logout() as any);
    expect([sessionStorage.length, localStorage.getItem(DRAFT_KEY)]).toEqual([0, null]);
  });
  it.each([["viewer", "/app/settings"], ["editor", "/app/team"], ["client", "/app/brands"]])("a %s who types %s lands home", async (role, route) => {
    const { calls } = open(route, as(role as any));
    expect(await screen.findByRole("heading", { name: /Hi, Alex/ }, slow)).toBeInTheDocument();
    expect(calls.some((c) => c.url === "/app/members")).toBe(false);
  });
});

describe("honest results", () => {
  it("team: an invitation whose email didn't go out", async () => {
    open("/app/team", as("owner"), { post: { "/app/invites": { ok: true, email_sent: false } } });
    await u.click(await screen.findByRole("button", { name: "Invite" }, slow));
    const d = within(screen.getByRole("dialog"));
    await u.type(d.getByLabelText("Email"), "a@example.com");
    await u.click(d.getByRole("button", { name: "Send invitation" }));
    expect(await screen.findByText(/the email didn't go out/)).toBeInTheDocument();
    expect(screen.queryByText(/Invitation sent/)).not.toBeInTheDocument();
  });
  it("team: an admin of some brands can only share those", async () => {
    const a = as("admin");
    open("/app/team", { ...a, memberships: [{ ...a.memberships[0], all_brands: false }] });
    await u.click(await screen.findByRole("button", { name: "Invite" }, slow));
    const d = within(screen.getByRole("dialog"));
    expect(d.queryByRole("checkbox", { name: "All brands" })).not.toBeInTheDocument();
    expect(d.getByRole("checkbox", { name: "Café Nube" })).toBeInTheDocument();
  });
  it("billing: no thanks until the plan is really active", async () => {
    open("/app/billing?checkout=done", as("owner"), { get: { "/auth/me": { user: as("owner") } }, post: { "/app/billing/sync": fail(502, "errors.server") } });
    expect(await screen.findByText(/still confirming your payment/, {}, slow)).toBeInTheDocument();
    expect(screen.queryByText("Thanks. Your plan is active.")).not.toBeInTheDocument();
  });
  it("email gallery: a test that failed", async () => {
    open("/admin/email-gallery", user({ platform_role: "owner" }), { post: { "/admin/email-previews/otp/send": { ok: false, to: "a@example.com" } } });
    await u.click(await screen.findByRole("button", { name: /Send me a test/ }, slow));
    expect(await screen.findByText(/didn't go out/)).toBeInTheDocument();
    expect(screen.queryByText(/Test sent/)).not.toBeInTheDocument();
  });
  it("accounts: says how many posts went back to drafts", async () => {
    open("/app/accounts", as("owner"), { get: { "/app/accounts": { items: [account()] } }, delete: { "/app/accounts/11": { ok: true, posts_to_draft: 2 } } });
    await u.click(await screen.findByRole("button", { name: /Disconnect/ }, slow));
    await u.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Disconnect" }));
    expect(await screen.findByText(/2 scheduled posts .* drafts again/)).toBeInTheDocument();
  });
});

describe("keyboard and time zones", () => {
  it("calendar: changes the date without dragging", async () => {
    const day = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
    const { calls } = open("/app/calendar", as("editor"), { get: { "/app/calendar": { items: [post({ scheduled_at: `${day}T09:15:00.000Z` })] } }, patch: { "/app/posts/40/schedule": { ok: true } } });
    await u.click(await screen.findByRole("radio", { name: "List" }, slow));
    await u.click(await screen.findByRole("button", { name: /Change the date of Cold brew/ }));
    const d = within(screen.getByRole("dialog"));
    expect(d.getByLabelText("Time")).toHaveValue("09:15");
    fireEvent.change(d.getByLabelText("Date"), { target: { value: "2030-05-01" } });
    await u.click(d.getByRole("button", { name: "Move post" }));
    await waitFor(() => expect(last(calls, "patch").body).toEqual({ scheduled_at: "2030-05-01T09:15:00.000Z" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
  it("calendar: today is the brand's today", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-22T12:00:00Z"), toFake: ["Date"] });
    try {
      open("/app/calendar", as("editor"), { get: { "/app/brands": { items: [brand({ timezone: "Pacific/Kiritimati" })] }, "/app/calendar": { items: [] } } });
      const cal = await screen.findByTestId("calendar", {}, slow);
      await waitFor(() => expect(cal.querySelector('[data-day="2026-12-23"]')!.outerHTML).toMatch(/today|aria-current/));
    } finally {
      vi.useRealTimers();
    }
  });
  it("grid rows open with a real button", async () => {
    const tenant = { id: 7, name: "Norte", slug: "norte", status: "active", plan: "pro", owner_email: "o@example.com", subscription_status: "active", current_period_end: null, cancel_at_period_end: false, max_brands: null, max_accounts: null, max_seats: null, member_count: 2, brand_count: 1, account_count: 1, post_count: 4, credits: 50, created_at: "2026-12-01T00:00:00.000Z" };
    let grants = 0;
    open("/admin/tenants", user({ platform_role: "owner" }), { get: { "/admin/tenants": grid([tenant]), "/admin/tenants/7": () => ({ tenant: { ...tenant, credits: 50 + grants }, members: [], brands: [], accounts: [] }) }, post: { "/admin/tenants/7/credits": () => ((grants = 100), { ok: true }) } });
    const b = (await screen.findAllByRole("button", { name: /^Norte/ }, slow))[0];
    b.focus();
    await u.keyboard("{Enter}");
    const dialog = await screen.findByRole("dialog");
    const d = within(dialog);
    // Giving credits doesn't wipe the limits being typed.
    await u.type(await d.findByLabelText("Max. brands"), "9");
    await u.click(d.getByRole("button", { name: "Give" }));
    await waitFor(() => expect(grants).toBe(100));
    expect(d.getByLabelText("Max. brands")).toHaveValue(9);
    // Focus stays inside, and a stray click outside doesn't discard.
    for (let i = 0; i < 25; i++) await u.tab();
    expect(dialog).toContainElement(document.activeElement as HTMLElement);
    fireEvent.mouseDown(dialog.parentElement!);
    fireEvent.click(dialog.parentElement!);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
  it("a time the clock skips moves ahead, like the server", () => {
    expect(fromZoned("2026-03-08", "02:30", "America/New_York")).toBe("2026-03-08T07:30:00.000Z");
    expect(fromZoned("2026-11-01", "12:00", "America/New_York")).toBe("2026-11-01T17:00:00.000Z");
  });
});
