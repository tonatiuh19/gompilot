import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { account, as, brand, fail, grid, mockApi, post, renderApp } from "@/test/render";
import PostEditor from "./PostEditor";
import Calendar from "./Calendar";
import Accounts, { nav } from "./Accounts";
import AiCreate from "./AiCreate";
import Approvals from "./Approvals";
import Billing from "./Billing";
import Brands from "./Brands";
import Inbox from "./Inbox";
import Plans from "./Plans";
import Team from "./Team";
import Tokens from "./Tokens";

const JPG = { id: 1, brand_id: 3, kind: "image", url: "https://blob/a.jpg", mime_type: "image/jpeg", filename: "a.jpg", source: "upload", size_bytes: 1, created_at: "2026-01-01T00:00:00.000Z" };
const base = {
  "/app/brands": { items: [brand()] },
  "/app/accounts": { items: [account(), account({ id: 12, network: "facebook", name: "Café Page", username: null })] },
  "/app/ai/status": { text: true, media: true, balance: 9, monthly_credits: 10, costs: {} },
  "/app/media": grid([JPG]),
  "/app/status": { status: { meta: true, encryption: true, blob: true, ai_text: true, ai_media: true }, insights: true },
};
const body = (calls: any[], method: string) => calls.filter((c) => c.method === method).at(-1)?.body;
let u: ReturnType<typeof userEvent.setup>;
beforeEach(() => {
  u = userEvent.setup();
});

describe("composer", () => {
  const open = (route = "/app/posts/new", role: any = "owner", get: object = {}, extra: object = {}) => {
    const calls = mockApi({ get: { ...base, ...get }, ...extra });
    renderApp(<PostEditor />, { route, path: "/app/posts/:id", signedIn: as(role) });
    return calls;
  };
  it("schedules in the brand's time zone on every healthy account", async () => {
    const calls = open("/app/posts/new", "owner", { "/app/brands": { items: [brand({ timezone: "America/Mexico_City" })] } }, { post: { "/app/posts": { post: post() } } });
    await u.type(await screen.findByLabelText("Caption"), "Hello");
    await screen.findByRole("button", { name: /@cafenube/ });
    await u.click(screen.getByRole("button", { name: "Add from library" }));
    await u.click(await screen.findByRole("button", { name: "a.jpg" }));
    await u.click(screen.getByRole("button", { name: "Use 1 selected" }));
    fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2030-01-10" } });
    fireEvent.change(screen.getByLabelText("Time"), { target: { value: "18:30" } });
    await u.click(screen.getByRole("button", { name: "Schedule" }));
    await waitFor(() => expect(body(calls, "post")).toMatchObject({ brand_id: 3, caption: "Hello", account_ids: [11, 12], scheduled_at: "2030-01-11T00:30:00.000Z", action: "schedule", media: [{ url: JPG.url }] }));
  });
  it("needs a date to schedule but not to save a draft", async () => {
    const calls = open("/app/posts/new", "owner", {}, { post: { "/app/posts": { post: post() } } });
    await u.click(await screen.findByRole("button", { name: "Schedule" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Choose the date and time.");
    expect(calls.some((c) => c.method === "post")).toBe(false);
    await u.click(screen.getByRole("button", { name: "Save draft" }));
    await waitFor(() => expect(body(calls, "post")).toMatchObject({ action: "draft", scheduled_at: null }));
  });
  it("editors ask for approval and can't publish now", async () => {
    open("/app/posts/new", "editor", { "/app/brands": { items: [brand({ require_approval: true })] } });
    expect(await screen.findByRole("button", { name: "Send for approval" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Publish now" })).not.toBeInTheDocument();
  });
  it("publishing now asks first", async () => {
    const calls = open("/app/posts/new", "owner", {}, { post: { "/app/posts": { post: post({ status: "published" }) } } });
    await u.click(await screen.findByRole("button", { name: "Publish now" }));
    expect(calls.some((c) => c.method === "post")).toBe(false);
    await u.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Publish now" }));
    await waitFor(() => expect(body(calls, "post").action).toBe("publish_now"));
  });
  it("shows what Meta would refuse, in words", async () => {
    open("/app/posts/new", "owner", {}, { post: { "/app/posts": fail(400, "validation.post.igImage") } });
    await u.click(await screen.findByRole("button", { name: "Save draft" }));
    expect(await screen.findByText("Instagram needs an image or video.")).toBeInTheDocument();
  });
  it("a published post is a record: no form, link to the post", async () => {
    open("/app/posts/40", "owner", { "/app/posts/40": { post: post({ status: "published", targets: [{ ...post().targets[0], status: "published", permalink: "https://ig/p" }] }) } });
    expect(await screen.findByRole("link", { name: /See the post/ })).toHaveAttribute("href", "https://ig/p");
    expect(screen.queryByLabelText("Caption")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete" })).not.toBeInTheDocument();
  });
  it("a client approves or explains what to change", async () => {
    const calls = open("/app/posts/40", "client", { "/app/posts/40": { post: post({ status: "pending_approval" }) } }, { post: { "/app/posts/40/review": { post: post() } } });
    await u.click(await screen.findByRole("button", { name: "Ask for changes" }));
    await u.click(screen.getByRole("button", { name: "Send comments" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Write what should change.");
    await u.type(screen.getByLabelText("What should change?"), "New logo");
    await u.click(screen.getByRole("button", { name: "Send comments" }));
    await waitFor(() => expect(body(calls, "post")).toEqual({ decision: "changes_requested", revision: 1, comment: "New logo" }));
  });
  it("writes with AI and puts the option in the caption", async () => {
    open("/app/posts/new", "owner", {}, { post: { "/app/ai/text": { options: ["Fresh brew, slow morning."] } } });
    await u.type(await screen.findByLabelText("What's the post about?"), "cold brew");
    await u.click(screen.getByRole("button", { name: /Write \(1 credit\)/ }));
    await u.click(await screen.findByRole("button", { name: "Use this" }));
    expect(screen.getByLabelText("Caption")).toHaveValue("Fresh brew, slow morning.");
  });
});

describe("calendar", () => {
  const day = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  const transfer = () => {
    const d: Record<string, string> = {};
    return { setData: (k: string, v: string) => void (d[k] = v), getData: (k: string) => d[k] };
  };
  const setup = async (role: any) => {
    const p = post({ scheduled_at: `${day}T09:15:00.000Z` });
    const calls = mockApi({ get: { ...base, "/app/calendar": { items: [p] } }, patch: { "/app/posts/40/schedule": { post: p } } });
    renderApp(<Calendar />, { route: "/app/calendar", signedIn: as(role) });
    const link = await screen.findByRole("link", { name: /Cold brew is back/ });
    const cells = [...screen.getByTestId("calendar").querySelectorAll<HTMLElement>("[data-day]")];
    return { calls, link, target: cells.filter((c) => c.dataset.day! > day)[0] };
  };
  it("dragging moves the day and keeps the time", async () => {
    const { calls, link, target } = await setup("editor");
    const dataTransfer = transfer();
    fireEvent.dragStart(link, { dataTransfer });
    fireEvent.drop(target, { dataTransfer });
    await waitFor(() => expect(body(calls, "patch")).toEqual({ scheduled_at: `${target.dataset.day}T09:15:00.000Z` }));
  });
  it("viewers can't drag or add", async () => {
    const { link } = await setup("viewer");
    expect(link).toHaveAttribute("draggable", "false");
    expect(screen.queryByRole("button", { name: /New post on/ })).not.toBeInTheDocument();
  });
  it("lists posts by day", async () => {
    await setup("viewer");
    await u.click(screen.getByRole("radio", { name: "List" }));
    expect(screen.getByRole("link", { name: /Cold brew is back/ })).toHaveTextContent("Scheduled");
  });
});

describe("accounts", () => {
  it("sends admins to Facebook", async () => {
    const go = vi.spyOn(nav, "go").mockImplementation(() => undefined);
    mockApi({ get: { ...base, "/app/brands/3/meta/connect-url": { url: "https://facebook.com/x" } } });
    renderApp(<Accounts />, { route: "/app/accounts", signedIn: as("admin") });
    await u.click(await screen.findByRole("button", { name: "Connect" }));
    await waitFor(() => expect(go).toHaveBeenCalledWith("https://facebook.com/x"));
  });
  it("connects only the accounts picked", async () => {
    const calls = mockApi({ get: { ...base, "/app/meta/connections/C1": { brand_id: 3, items: [{ key: "facebook:1", network: "facebook", name: "Page A", username: null, picture_url: null }, { key: "facebook:2", network: "facebook", name: "Someone else's page", username: null, picture_url: null }] } }, post: { "/app/meta/connections/C1": { connected: 1 } } });
    renderApp(<Accounts />, { route: "/app/accounts?connection=C1&brand=3", signedIn: as("owner") });
    await u.click(await screen.findByRole("checkbox", { name: /Someone else/ }));
    await u.click(screen.getByRole("button", { name: "Connect 1" }));
    await waitFor(() => expect(body(calls, "post")).toEqual({ keys: ["facebook:1"] }));
    expect(await screen.findByText("1 account connected")).toBeInTheDocument();
  });
  it("explains a failed connection; viewers can't connect", async () => {
    mockApi({ get: base });
    renderApp(<Accounts />, { route: "/app/accounts?connect_error=errors.connectCancelled", signedIn: as("viewer") });
    expect(await screen.findByRole("alert")).toHaveTextContent("You canceled the connection.");
    expect(screen.queryByRole("button", { name: "Connect" })).not.toBeInTheDocument();
  });
  it("disconnecting asks first", async () => {
    const calls = mockApi({ get: base, delete: { "/app/accounts/11": { ok: true } } });
    renderApp(<Accounts />, { route: "/app/accounts", signedIn: as("owner") });
    await u.click(await screen.findByRole("button", { name: "Disconnect Café" }));
    expect(calls.some((c) => c.method === "delete")).toBe(false);
    await u.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Disconnect" }));
    await waitFor(() => expect(calls.some((c) => c.method === "delete")).toBe(true));
  });
});

describe("AI", () => {
  it("creates an image, shows it and offers to use it", async () => {
    const calls = mockApi({ get: { ...base, "/app/ai/jobs": grid([]), "/app/ai/jobs/9": { job: { id: 9, brand_id: 3, kind: "image", status: "succeeded", credits: 4, prompt: "x", output: { media: [JPG] }, error: null, created_at: "2026-01-01T00:00:00.000Z" } } }, post: { "/app/ai/media": { job_id: 9 } } });
    renderApp(<AiCreate />, { route: "/app/ai", signedIn: as("editor") });
    await u.type(await screen.findByLabelText(/Describe it/), "cold brew on wood");
    await u.click(screen.getByRole("button", { name: "Create (4 credits)" }));
    expect(await screen.findByRole("link", { name: "Use in a post" })).toHaveAttribute("href", expect.stringContaining(encodeURIComponent(JPG.url)));
    expect(body(calls, "post")).toMatchObject({ brand_id: 3, kind: "image", format: "portrait" });
  });
  it("editing needs an image; not enough credits is explained", async () => {
    mockApi({ get: { ...base, "/app/ai/jobs": grid([]) }, post: { "/app/ai/media": fail(402, "errors.noCredits") } });
    renderApp(<AiCreate />, { route: "/app/ai", signedIn: as("editor") });
    await u.click(await screen.findByRole("radio", { name: /Remove background/ }));
    await u.click(screen.getByRole("button", { name: "Create (2 credits)" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Choose an image first.");
    await u.click(screen.getByRole("radio", { name: /^Image/ }));
    await u.type(screen.getByLabelText(/Describe it/), "coffee");
    await u.click(screen.getByRole("button", { name: "Create (4 credits)" }));
    expect(await screen.findByText("You don't have enough AI credits.")).toBeInTheDocument();
  });
  it("applies only the ideas left checked", async () => {
    const item = (topic: string) => ({ date: "2027-01-05", time: "10:00", post_type: "post", topic, caption: "c", visual_brief: "" });
    const calls = mockApi({ get: { ...base, "/app/plans": grid([{ id: 2, brand_id: 3, brand_name: "Café Nube", month: "2027-01", goal: "", status: "ready", items: [item("One"), item("Two")], created_at: "2026-12-01T00:00:00.000Z" }]) }, post: { "/app/plans/2/apply": { created: 1 } } });
    renderApp(<Plans />, { route: "/app/plans", signedIn: as("editor") });
    await u.click((await screen.findAllByText(/January 2027/))[0]);
    await u.click(await screen.findByRole("checkbox", { name: /One/ }));
    await u.click(screen.getByRole("button", { name: "Add 1 to the calendar" }));
    await waitFor(() => expect(body(calls, "post")).toEqual({ indexes: [1] }));
  });
});

describe("team, brands, links, tokens, billing, inbox", () => {
  it("inviting a client needs a brand", async () => {
    const calls = mockApi({ get: { ...base, "/app/members": grid([]), "/app/invites": { items: [] } }, post: { "/app/invites": { ok: true } } });
    renderApp(<Team />, { route: "/app/team", signedIn: as("owner") });
    await u.click(await screen.findByRole("button", { name: "Invite" }));
    const d = within(screen.getByRole("dialog"));
    await u.type(d.getByLabelText("Email"), "Ana@Client.com");
    await u.click(d.getByRole("radio", { name: /Client approver/ }));
    await u.click(d.getByRole("button", { name: "Send invitation" }));
    expect(d.getByRole("alert")).toHaveTextContent("Choose at least one brand.");
    await u.click(d.getByRole("checkbox", { name: "Café Nube" }));
    await u.click(d.getByRole("button", { name: "Send invitation" }));
    await waitFor(() => expect(body(calls, "post")).toEqual({ email: "ana@client.com", role: "client", brand_ids: [3] }));
    expect(await screen.findByText("Invitation sent to ana@client.com")).toBeInTheDocument();
  });
  it("edits a brand", async () => {
    const calls = mockApi({ get: base, patch: { "/app/brands/3": { ok: true } } });
    renderApp(<Brands />, { route: "/app/brands", signedIn: as("owner") });
    await u.click(await screen.findByRole("button", { name: /Café Nube/ }));
    await u.clear(screen.getByLabelText("Name"));
    await u.type(screen.getByLabelText("Name"), "Nube");
    await u.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(body(calls, "patch")).toMatchObject({ name: "Nube", kit: { colors: ["#0c8097"] } }));
  });
  it("creates an approval link and shows it once", async () => {
    mockApi({ get: { ...base, "/app/posts": grid([]), "/app/approval-links": grid([]) }, post: { "/app/approval-links": { id: 1, url: "https://gompilot.com/review/abc" } } });
    renderApp(<Approvals />, { route: "/app/approvals", signedIn: as("admin") });
    await u.click(await screen.findByRole("button", { name: "Link for a client" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Create link" })).toBeEnabled());
    await u.click(screen.getByRole("button", { name: "Create link" }));
    expect(await screen.findByDisplayValue("https://gompilot.com/review/abc")).toBeInTheDocument();
  });
  it("shows a token once", async () => {
    mockApi({ get: { "/app/tokens": { items: [] } }, post: { "/app/tokens": { token: "gp_secret" } } });
    renderApp(<Tokens />, { route: "/app/tokens", signedIn: as("owner") });
    await u.type(screen.getByLabelText("Name"), "Claude");
    await u.click(screen.getByRole("button", { name: "Create token" }));
    expect(await screen.findByDisplayValue("gp_secret")).toBeInTheDocument();
    await u.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.queryByDisplayValue("gp_secret")).not.toBeInTheDocument();
  });
  it("goes to checkout, and syncs when coming back", async () => {
    const go = vi.spyOn(nav, "go").mockImplementation(() => undefined);
    const plan = { plan_key: "free", name: "Free", price_cents: 0, currency: "usd", is_public: true, max_brands: 1, max_accounts: 2, max_seats: 2, max_posts_month: 15, monthly_credits: 10 };
    const use = { used: 1, max: 2 };
    const calls = mockApi({ get: { "/app/billing": { plan, billing_plan: "free", subscription_status: "active", current_period_end: null, cancel_at_period_end: false, payments_ready: true, usage: { brands: use, accounts: use, seats: use, posts: use }, credits: { balance: 9, monthly: 9, extra: 0 }, plans: [plan, { ...plan, plan_key: "pro", name: "Pro", price_cents: 2900 }] }, "/app/billing/credits": grid([]), "/auth/me": { user: as("owner") } }, post: { "/app/billing/checkout": { url: "https://stripe" }, "/app/billing/sync": { ok: true } } });
    renderApp(<Billing />, { route: "/app/billing?checkout=done", signedIn: as("owner") });
    expect(await screen.findByText("Thanks. Your plan is active.")).toBeInTheDocument();
    expect(calls.some((c) => c.url === "/app/billing/sync")).toBe(true);
    await u.click(screen.getByRole("button", { name: "Choose Pro" }));
    await waitFor(() => expect(go).toHaveBeenCalledWith("https://stripe"));
    expect(body(calls, "post")).toEqual({ plan: "pro" });
  });
  it("suggests a reply and sends it", async () => {
    const row = { id: 8, brand_id: 3, brand_name: "Café Nube", network: "instagram", account_name: "Café", author_name: "Ana", message: "Are you open?", status: "open", reply_text: null, permalink: null, commented_at: "2026-12-01T00:00:00.000Z" };
    const calls = mockApi({ get: { ...base, "/app/inbox": grid([row]) }, post: { "/app/inbox/8/suggest": { options: ["Yes, until 9!"] }, "/app/inbox/8/reply": { ok: true } } });
    renderApp(<Inbox />, { route: "/app/inbox", signedIn: as("editor") });
    await u.click((await screen.findAllByText("Are you open?"))[0]);
    await u.click(screen.getByRole("button", { name: /Suggest a reply/ }));
    await u.click(await screen.findByRole("button", { name: "Yes, until 9!" }));
    await u.click(screen.getByRole("button", { name: "Reply" }));
    await waitFor(() => expect(body(calls, "post")).toEqual({ message: "Yes, until 9!" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
});
