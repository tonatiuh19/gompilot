import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { fail, grid, mockApi, renderApp, user } from "@/test/render";
import Tenants from "./Tenants";
import Users from "./Users";
import { Publishing, Waitlist } from "./Lists";
import PlansAdmin from "./PlansAdmin";
import SettingsAdmin from "./SettingsAdmin";
import EmailGallery, { forceDark } from "./EmailGallery";

const at = "2026-12-01T00:00:00.000Z";
const tenant = { id: 7, name: "Norte", slug: "norte", status: "active", plan: "pro", owner_email: "o@example.com", subscription_status: "active", current_period_end: null, cancel_at_period_end: false, max_brands: null, max_accounts: null, max_seats: null, member_count: 2, brand_count: 1, account_count: 1, post_count: 4, credits: 50, created_at: at };
const admin = (role: any = "owner") => user({ platform_role: role });
let u: ReturnType<typeof userEvent.setup>;
beforeEach(() => {
  u = userEvent.setup();
});
const last = (calls: any[], m: string) => calls.filter((c) => c.method === m).at(-1);

describe("workspaces", () => {
  const get = { "/admin/tenants": grid([tenant]), "/admin/tenants/7": { tenant, members: [], brands: [], accounts: [] } };
  it("filters, sorts and searches on the server", async () => {
    const calls = mockApi({ get });
    renderApp(<Tenants />, { route: "/admin/tenants", signedIn: admin() });
    await screen.findAllByText("Norte");
    await u.selectOptions(screen.getByLabelText("Plan"), "pro");
    await waitFor(() => expect(last(calls, "get").params).toMatchObject({ plan: "pro", page: 1 }));
    await u.type(screen.getByRole("searchbox"), "nor");
    await waitFor(() => expect(last(calls, "get").params).toMatchObject({ q: "nor", plan: "pro" }));
    await u.click(screen.getByRole("button", { name: /^Workspace/ }));
    await waitFor(() => expect(last(calls, "get").params).toMatchObject({ sort_by: "name", sort_dir: "ASC" }));
  });
  it("sends only what changed, and gives credits", async () => {
    const calls = mockApi({ get, patch: { "/admin/tenants/7": { ok: true } }, post: { "/admin/tenants/7/credits": { ok: true } } });
    renderApp(<Tenants />, { route: "/admin/tenants?open=7", signedIn: admin("admin") });
    const d = within(await screen.findByRole("dialog"));
    await u.type(await d.findByLabelText("Max. brands"), "9");
    await u.click(d.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(last(calls, "patch").body).toEqual({ max_brands: 9, max_accounts: null, max_seats: null }));
    await u.click(d.getByRole("button", { name: "Give" }));
    await waitFor(() => expect(last(calls, "post").body).toEqual({ amount: 100 }));
  });
  it("explains why a Stripe plan can't be overwritten; support is read-only", async () => {
    mockApi({ get, patch: { "/admin/tenants/7": fail(409, "errors.planManagedByStripe") } });
    const { unmount } = renderApp(<Tenants />, { route: "/admin/tenants?open=7", signedIn: admin() });
    await u.selectOptions(await within(await screen.findByRole("dialog")).findByLabelText("Plan"), "agency");
    await u.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Save" }));
    expect(await screen.findByText(/pays through Stripe/)).toBeInTheDocument();
    unmount();
    renderApp(<Tenants />, { route: "/admin/tenants?open=7", signedIn: admin("support") });
    const d = within(await screen.findByRole("dialog"));
    await d.findByText("Plan and limits");
    expect(d.queryByRole("button", { name: "Save" })).not.toBeInTheDocument();
    expect(d.queryByRole("button", { name: "Give" })).not.toBeInTheDocument();
  });
});

describe("the rest", () => {
  it("adds someone to the platform team; admins can't", async () => {
    const calls = mockApi({ get: { "/admin/users": grid([]) }, post: { "/admin/users/invite": { ok: true } } });
    const { unmount } = renderApp(<Users />, { signedIn: admin() });
    await u.click(await screen.findByRole("button", { name: /Add to the platform team/ }));
    const d = within(screen.getByRole("dialog"));
    await u.type(d.getByLabelText("Email"), "s@example.com");
    await u.type(d.getByLabelText("Name"), "Sam");
    await u.selectOptions(d.getByLabelText(/Platform role/), "support");
    await u.click(d.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(last(calls, "post").body).toEqual({ email: "s@example.com", full_name: "Sam", platform_role: "support" }));
    unmount();
    renderApp(<Users />, { signedIn: admin("admin") });
    expect(screen.queryByRole("button", { name: /Add to the platform team/ })).not.toBeInTheDocument();
  });
  it("approves from the waitlist", async () => {
    const calls = mockApi({ get: { "/admin/waitlist": grid([{ id: 4, email: "w@example.com", name: null, business_type: "agency", status: "waiting", created_at: at }]) }, patch: { "/admin/waitlist/4": { ok: true } } });
    renderApp(<Waitlist />, { signedIn: admin() });
    await u.click((await screen.findAllByRole("button", { name: "Approve" }))[0]);
    await waitFor(() => expect(last(calls, "patch").body).toEqual({ status: "approved" }));
  });
  it("only roles that can retry see Try again", async () => {
    const row = { id: 1, post_id: 40, tenant_name: "Norte", brand_name: "Café", account_name: "Café", network: "facebook", post_type: "post", status: "failed", attempts: 5, last_error: "Token expired", scheduled_at: at, published_at: null };
    mockApi({ get: { "/admin/publishing": grid([row]) } });
    const { unmount } = renderApp(<Publishing />, { signedIn: admin() });
    expect((await screen.findAllByRole("button", { name: "Try again" })).length).toBeGreaterThan(0);
    unmount();
    renderApp(<Publishing />, { signedIn: admin("support") });
    expect((await screen.findAllByText("Token expired")).length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();
  });
  it("edits plan limits; only the platform owner", async () => {
    const plan = { plan_key: "pro", name: "Pro", price_cents: 2900, currency: "usd", is_public: true, max_brands: 3, max_accounts: 10, max_seats: 5, max_posts_month: 0, monthly_credits: 300, stripe_price_id: null };
    const calls = mockApi({ get: { "/admin/plans": { items: [plan] } }, patch: { "/admin/plans/pro": { ok: true } } });
    const { unmount } = renderApp(<PlansAdmin />, { signedIn: admin() });
    const f = await screen.findByLabelText("Credits a month");
    await u.clear(f);
    await u.type(f, "400");
    await u.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(last(calls, "patch").body).toMatchObject({ monthly_credits: 400, max_brands: 3, stripe_price_id: null }));
    unmount();
    renderApp(<PlansAdmin />, { signedIn: admin("admin") });
    expect(await screen.findByLabelText("Credits a month")).toBeDisabled();
  });
  it("closes sign-ups with one switch", async () => {
    const calls = mockApi({ get: { "/admin/settings": { items: [{ setting_key: "signup_mode", setting_value: "open" }] } }, put: { "/admin/settings": { ok: true } } });
    renderApp(<SettingsAdmin />, { signedIn: admin() });
    await u.click(await screen.findByRole("radio", { name: /Waitlist only/ }));
    await waitFor(() => expect(last(calls, "put").body).toEqual({ signup_mode: "waitlist" }));
  });
  it("previews emails in a sandbox and tests to your own inbox", async () => {
    mockApi({ get: { "/admin/email-previews": { items: [{ key: "otp", subject: "Your code" }] }, "/admin/email-previews/otp": { subject: "Your code", html: "<p>x</p>", text: "x" } }, post: { "/admin/email-previews/otp/send": { to: "alex@example.com" } } });
    renderApp(<EmailGallery />, { signedIn: admin() });
    expect(await screen.findByTitle("Your code")).toHaveAttribute("sandbox", "");
    await u.click(screen.getByRole("button", { name: /Send me a test/ }));
    expect(await screen.findByText("Test sent to alex@example.com")).toBeInTheDocument();
    expect(forceDark("@media (prefers-color-scheme: dark){a{}}")).toBe("@media all{a{}}");
  });
});
