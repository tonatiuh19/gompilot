import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { render } from "@testing-library/react";
import { App } from "@/App";
import { as, fail, mockApi, post, renderApp, user } from "@/test/render";
import { DRAFT_KEY } from "@/store/slices/wizardSlice";
import Login, { safeNext } from "./Login";
import Wizard from "./Wizard";
import Invite from "./Invite";
import Review from "./Review";

const CONFIG = { signup_mode: "open", plans: [] };
const fresh = () => ({ ...user(), memberships: [], active_tenant_id: null });
let u: ReturnType<typeof userEvent.setup>;
beforeEach(() => {
  u = userEvent.setup();
});

describe("login", () => {
  it("only follows in-app next paths", () => {
    expect(safeNext("/app/posts/4")).toBe("/app/posts/4");
    for (const bad of [null, "https://evil.com", "//evil.com", "/\\evil.com", "/apple", "javascript:alert(1)"]) expect(safeNext(bad)).toBeNull();
  });
  it("email, code, workspace", async () => {
    let signedIn = false;
    const calls = mockApi({ get: { "/auth/me": () => (signedIn ? { user: as("owner") } : fail(401, "errors.unauthorized")) }, post: { "/auth/otp/request": { sent: true }, "/auth/otp/verify": () => ((signedIn = true), { ok: true }) } });
    renderApp(<Login />, { route: "/login", path: "/login" });
    await u.type(await screen.findByLabelText("Email"), "Me@Example.com");
    await u.click(screen.getByRole("button", { name: "Send my code" }));
    await u.click(await screen.findByLabelText("Digit 1 of 6"));
    await u.paste("123456");
    expect(await screen.findByText("app-page")).toBeInTheDocument();
    expect(calls.find((c) => c.url === "/auth/otp/request")!.body).toMatchObject({ email: "me@example.com", website: "" });
  });
});

describe("wizard", () => {
  const next = () => u.click(screen.getByRole("button", { name: /Continue|Skip for now/ }));
  it("goes from zero to a launched workspace", async () => {
    let state: "out" | "new" | "member" = "out";
    const calls = mockApi({
      get: { "/config": CONFIG, "/wizard/draft": { draft: null }, "/auth/me": () => (state === "out" ? fail(401, "errors.unauthorized") : { user: state === "new" ? fresh() : as("owner") }) },
      post: { "/auth/otp/request": { sent: true }, "/auth/otp/verify": () => ((state = "new"), { ok: true }), "/wizard/launch": () => ((state = "member"), { tenant_id: 7, brand_id: 3, invites_skipped: 0 }) },
      put: { "/wizard/draft": { ok: true } },
    });
    renderApp(<Wizard />, { route: "/start", path: "/start" });
    await screen.findByRole("heading", { name: "Who are we flying for?" });
    await next();
    expect(screen.getByRole("alert")).toHaveTextContent("Pick one to continue.");
    await u.click(screen.getByRole("radio", { name: /Agency/ }));
    await next();
    await u.type(screen.getByLabelText("Your agency's name"), "Norte");
    await u.type(screen.getByLabelText("Your first client's brand"), "Café Nube");
    await u.click(screen.getByRole("radio", { name: "Food and drink" }));
    await next();
    await u.click(screen.getByRole("radio", { name: "Playful" }));
    await next();
    await u.click(screen.getByRole("button", { name: "Tue" }));
    expect(screen.getByText("4 posts a week")).toBeInTheDocument();
    await next();
    await u.type(screen.getByLabelText("Email"), "ana@example.com{enter}");
    await next();
    // Typed so far is already safe in this browser.
    expect(JSON.parse(localStorage.getItem(DRAFT_KEY)!).data.brand_name).toBe("Café Nube");
    await u.type(await screen.findByLabelText("Email"), "me@example.com");
    await u.click(screen.getByRole("button", { name: "Send my code" }));
    await u.click(await screen.findByLabelText("Digit 1 of 6"));
    await u.paste("123456");
    await u.click(await screen.findByRole("button", { name: "Launch my workspace" }));
    expect(await screen.findByText("We're flying")).toBeInTheDocument();
    expect(calls.find((c) => c.url === "/wizard/launch")!.body).toMatchObject({ business_type: "agency", workspace_name: "Norte", brand_name: "Café Nube", industry: "food", voice: "playful", weekly_goal: 4, invites: [{ email: "ana@example.com", role: "editor" }] });
    expect(await screen.findByText("app-page", {}, { timeout: 4000 })).toBeInTheDocument();
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
  });
  it("resumes a draft and a failed launch keeps it", async () => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ step: "launch", data: { business_type: "business", brand_name: "Saved", days: [1] } }));
    const { makeStore } = await import("@/store");
    const state = makeStore().getState() as any;
    mockApi({ get: { "/config": CONFIG, "/wizard/draft": { draft: null } }, post: { "/wizard/launch": fail(409, "errors.tooManyWorkspaces") } });
    renderApp(<Wizard />, { route: "/start", path: "/start", signedIn: fresh(), state: { wizard: state.wizard } });
    expect(await screen.findByText("Saved")).toBeInTheDocument();
    await u.click(screen.getByRole("button", { name: "Launch my workspace" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("limit of workspaces");
    expect(localStorage.getItem(DRAFT_KEY)).not.toBeNull();
  });
  it("becomes a waitlist form when sign-ups are closed", async () => {
    const calls = mockApi({ get: { "/config": { ...CONFIG, signup_mode: "waitlist" }, "/auth/me": fail(401, "errors.unauthorized") }, post: { "/waitlist": { ok: true } } });
    renderApp(<Wizard />, { route: "/start", path: "/start" });
    await u.type(await screen.findByLabelText("Email"), "w@example.com");
    await u.click(screen.getByRole("button", { name: "Save my place" }));
    expect(await screen.findByText("You're on the list")).toBeInTheDocument();
    expect(calls.find((c) => c.method === "post")!.body).toMatchObject({ email: "w@example.com", business_type: "business" });
  });
  it("people with a workspace go to it", async () => {
    mockApi({ get: { "/config": CONFIG, "/wizard/draft": { draft: null } } });
    renderApp(<Wizard />, { route: "/start", path: "/start", signedIn: user() });
    expect(await screen.findByText("app-page")).toBeInTheDocument();
  });
});

describe("invitation", () => {
  const invite = { invite: { tenant_name: "Norte", role: "client", email: "alex@example.com", invited_by: "Olga" } };
  const open = (get: object, signedIn: any) => {
    const calls = mockApi({ get: { "/invites/t1": get, "/auth/me": { user: user() } }, post: { "/invites/t1/accept": { tenant_id: 7 } } });
    renderApp(<Invite />, { route: "/invite/t1", path: "/invite/:token", signedIn });
    return calls;
  };
  it("accepts", async () => {
    open(invite, fresh());
    await u.click(await screen.findByRole("button", { name: "Accept invitation" }));
    expect(await screen.findByText("app-page")).toBeInTheDocument();
  });
  it("refuses the wrong account and explains", async () => {
    open(invite, { ...fresh(), email: "other@example.com" });
    expect(await screen.findByText(/is for alex@example.com/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Accept invitation" })).not.toBeInTheDocument();
  });
  it("signed out: asks to sign in with the invited email", async () => {
    open(invite, null);
    expect(await screen.findByLabelText("Email")).toHaveValue("alex@example.com");
  });
  it("expired", async () => {
    open(fail(410, "errors.inviteInvalid"), fresh());
    expect(await screen.findByRole("alert")).toHaveTextContent("already used");
  });
});

describe("client review link", () => {
  const p = post({ status: "pending_approval" });
  const page = { brand_name: "Café Nube", label: "January", expires_at: "2030-01-01T00:00:00.000Z", timezone: "UTC", posts: [{ ...p, networks: ["instagram"], account_name: "Café" }] };
  it("asks for a name, then approves", async () => {
    const calls = mockApi({ get: { "/review/t": page }, post: { "/review/t/posts/40": { ok: true } } });
    renderApp(<Review />, { route: "/review/t", path: "/review/:token" });
    await u.click(await screen.findByRole("button", { name: "Approve" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Write your name first.");
    await u.type(screen.getByLabelText(/Your name/), "Ana");
    await u.click(screen.getByRole("button", { name: "Approve" }));
    expect(await screen.findByText("Approved")).toBeInTheDocument();
    expect(calls.find((c) => c.method === "post")!.body).toEqual({ decision: "approved", revision: 1, comment: undefined, name: "Ana" });
  });
  it("explains an expired link", async () => {
    mockApi({ get: { "/review/t": fail(410, "errors.linkExpired") } });
    renderApp(<Review />, { route: "/review/t", path: "/review/:token" });
    expect(await screen.findByRole("alert")).toHaveTextContent("This link expired");
  });
});

describe("site", () => {
  const go = (path: string) => {
    vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
    return render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
  };
  it.each([["/privacy", "Privacy"], ["/terms", "Terms"], ["/data-deletion", "Data deletion"], ["/es/privacy", "Privacidad"], ["/es/data-deletion", "Eliminación de datos"]])("%s", (path, title) => {
    go(path);
    expect(screen.getByRole("heading", { level: 1, name: title })).toBeInTheDocument();
  });
  it("sign up opens the wizard", async () => {
    mockApi({ get: { "/config": CONFIG, "/auth/me": fail(401, "errors.unauthorized") } });
    go("/signup");
    await waitFor(() => expect(screen.getByRole("heading", { name: "Who are we flying for?" })).toBeInTheDocument(), { timeout: 8000 });
  });
});
