/** Every route renders for the role that uses it, through the real router, shell and store. */
import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PortalRoutes } from "@/portal/PortalApp";
import { API } from "./fixtures";
import { as, mockApi, renderApp, user } from "./render";

vi.mock("@/studio/Canvas", () => ({ default: () => <div data-testid="canvas" />, exportJpeg: async () => new File(["x"], "d.jpg", { type: "image/jpeg" }) }));

describe("workspace pages", () => {
  it.each([
    ["/app", /Hi, Alex/],
    ["/app/posts", /^Posts$/],
    ["/app/posts/new", /New post/],
    ["/app/calendar", /^Calendar$/],
    ["/app/approvals", /^Approvals$/],
    ["/app/ai", /^Create with AI$/],
    ["/app/plans", /^Content plans$/],
    ["/app/studio", /^Studio$/],
    ["/app/media", /^Media library$/],
    ["/app/inbox", /^Comments$/],
    ["/app/insights", /^Insights$/],
    ["/app/accounts", /^Social accounts$/],
    ["/app/brands", /^Brands$/],
    ["/app/team", /^Team$/],
    ["/app/billing", /^Billing$/],
    ["/app/tokens", /^API tokens$/],
    ["/app/settings", /^Settings$/],
    ["/app/notifications", /^Notifications$/],
    ["/app/profile", /^My profile$/],
    ["/app/nope", /doesn't exist/],
  ])("%s", async (route, title) => {
    const calls = mockApi({ get: API });
    renderApp(<PortalRoutes />, { route, signedIn: as("owner") });
    expect(await screen.findByRole("heading", { name: title }, { timeout: 5000 })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText("Loading")).not.toBeInTheDocument());
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(calls.length).toBeGreaterThan(0);
  });
  it("says the right number of things", async () => {
    mockApi({ get: API });
    renderApp(<PortalRoutes />, { route: "/app/billing", signedIn: as("owner") });
    expect((await screen.findAllByText("1 brand", {}, { timeout: 5000 })).length).toBeGreaterThan(0);
    expect(screen.getAllByText("2 social accounts").length).toBeGreaterThan(0);
  });
  it("opens the studio editor from a template", async () => {
    mockApi({ get: API });
    renderApp(<PortalRoutes />, { route: "/app/studio/new?template=headline", signedIn: as("editor") });
    expect(await screen.findByTestId("canvas", {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Big news goes here" })).toBeInTheDocument();
  });
});

describe("Command Center pages", () => {
  it.each([
    ["/admin", /Everything in the air/],
    ["/admin/tenants", /^Workspaces$/],
    ["/admin/users", /^Users$/],
    ["/admin/waitlist", /^Waitlist$/],
    ["/admin/publishing", /^Publishing$/],
    ["/admin/ai", /^AI usage$/],
    ["/admin/emails", /^Sent emails$/],
    ["/admin/audit", /^Audit log$/],
    ["/admin/payments", /^Payments$/],
    ["/admin/plans", /^Plans$/],
    ["/admin/email-gallery", /^Email gallery$/],
    ["/admin/settings", /^Settings$/],
    ["/admin/profile", /^My profile$/],
  ])("%s", async (route, title) => {
    mockApi({ get: API });
    renderApp(<PortalRoutes />, { route, signedIn: user({ platform_role: "owner" }) });
    expect(await screen.findByRole("heading", { name: title, level: 1 }, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
  it("sends customers back to their workspace", async () => {
    mockApi({ get: API });
    renderApp(<PortalRoutes />, { route: "/admin", signedIn: as("owner") });
    expect(await screen.findByRole("heading", { name: /Hi, Alex/ }, { timeout: 5000 })).toBeInTheDocument();
  });
});

describe("navigation by role", () => {
  const labels = async (u: ReturnType<typeof user>, route: string) => {
    mockApi({ get: API });
    renderApp(<PortalRoutes />, { route, signedIn: u });
    const nav = await screen.findByRole("navigation", { name: route === "/admin" ? "Command Center" : "Workspace" }, { timeout: 5000 });
    return [...nav.querySelectorAll("a")].map((a) => a.textContent);
  };
  it("a client approver sees only what they review", async () => {
    expect(await labels(as("client"), "/app")).toEqual(["Dashboard", "Calendar", "Posts", "Approvals", "Media library", "Insights", "My profile"]);
  });
  it("an editor has no team, billing or settings", async () => {
    const l = await labels(as("editor"), "/app");
    expect(l).toContain("Studio");
    for (const x of ["Team", "Billing", "Settings", "Brands", "API tokens"]) expect(l).not.toContain(x);
  });
  it("support sees no money", async () => {
    const l = await labels(user({ platform_role: "support" }), "/admin");
    expect(l).toContain("Workspaces");
    for (const x of ["Payments", "AI usage", "Audit log", "Waitlist"]) expect(l).not.toContain(x);
    expect(screen.queryByText("Monthly revenue")).not.toBeInTheDocument();
  });
  it("groups the menu under category headings", async () => {
    await labels(user({ platform_role: "owner" }), "/admin");
    expect([...document.querySelectorAll(".portal-nav-section")].map((e) => e.textContent)).toEqual(["Overview", "Customers", "Operations", "Money", "Platform"]);
  });
});
