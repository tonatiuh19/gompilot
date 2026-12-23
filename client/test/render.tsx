/**
 * UI test helper: real Redux store + router + i18n (EN). The network is mocked by
 * stubbing the shared axios instance (`mockApi`), so thunks run exactly as in production.
 */
import type { ReactElement } from "react";
import { render } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { I18nextProvider } from "react-i18next";
import { vi } from "vitest";
import i18n from "@/i18n";
import { api } from "@/lib/api";
import { makeStore, type RootState } from "@/store";
import type { SessionUser } from "@shared/api";

void i18n.changeLanguage("en");

type Handler = (url: string, body?: any, config?: any) => any;
export function mockApi(routes: Partial<Record<"get" | "post" | "patch" | "put" | "delete", Record<string, Handler | object>>>) {
  const calls: Array<{ method: string; url: string; body?: any; params?: any }> = [];
  for (const method of ["get", "post", "patch", "put", "delete"] as const) {
    vi.spyOn(api, method as any).mockImplementation((async (url: string, a?: any, b?: any) => {
      const body = method === "get" || method === "delete" ? undefined : a;
      const config = method === "get" || method === "delete" ? a : b;
      calls.push({ method, url, body, params: config?.params });
      const table = routes[method] ?? {};
      const key = Object.keys(table).find((k) => (k.endsWith("*") ? url.startsWith(k.slice(0, -1)) : k === url));
      if (!key) {
        const err: any = new Error(`unmocked ${method.toUpperCase()} ${url}`);
        err.isAxiosError = true;
        err.response = { status: 404, data: { error: "errors.notFound" } };
        throw err;
      }
      const h = table[key];
      const out = typeof h === "function" ? await (h as Handler)(url, body, config) : h;
      if (out && (out as any).__status) {
        const err: any = new Error("api error");
        err.isAxiosError = true;
        err.response = { status: (out as any).__status, data: (out as any).data };
        throw err;
      }
      return { data: out };
    }) as any);
  }
  return calls;
}

export const fail = (status: number, error: string, extra: object = {}) => ({ __status: status, data: { error, ...extra } });

export function user(over: Partial<SessionUser> = {}): SessionUser {
  return {
    id: 1,
    public_id: "U1",
    email: "alex@example.com",
    full_name: "Alex Gomez",
    locale: "en",
    platform_role: null,
    memberships: [{ tenant_id: 7, tenant_name: "Norte Studio", tenant_slug: "norte", tenant_status: "active", role: "owner", all_brands: true, plan: "agency" }],
    active_tenant_id: 7,
    ...over,
  };
}

const LoginStub = () => <div data-next={new URLSearchParams(useLocation().search).get("next") ?? ""}>login-page</div>;

export function renderApp(ui: ReactElement, opts: { route?: string; path?: string; state?: Partial<RootState>; signedIn?: SessionUser | null } = {}) {
  const preloaded: any = { ...(opts.state ?? {}) };
  if (opts.signedIn !== undefined) {
    const base = makeStore().getState().auth;
    preloaded.auth = { ...base, user: opts.signedIn, bootstrapped: true };
  }
  const store = makeStore(preloaded);
  const utils = render(
    <Provider store={store}>
      <I18nextProvider i18n={i18n}>
        <MemoryRouter initialEntries={[opts.route ?? "/"]}>
          <Routes>
            <Route path={opts.path ?? "*"} element={ui} />
            <Route path="/login" element={<LoginStub />} />
            {/* Redirect targets — skipped when the test itself renders under /app. */}
            {(opts.path ?? opts.route ?? "/").startsWith("/app") || !opts.path ? null : <Route path="/app/*" element={<div>app-page</div>} />}
          </Routes>
        </MemoryRouter>
      </I18nextProvider>
    </Provider>,
  );
  return { store, ...utils };
}

/** Signed-in user with one workspace role. */
export const as = (role: SessionUser["memberships"][number]["role"]) => {
  const u = user();
  return { ...u, memberships: [{ ...u.memberships[0], role }] };
};
export const grid = (items: unknown[], over: object = {}) => ({ ok: true, items, pagination: { page: 1, limit: 25, total: items.length, totalPages: 1, ...over } });
export const brand = (over: object = {}) => ({ id: 3, name: "Café Nube", industry: "food", timezone: "UTC", language: "en", require_approval: false, status: "active", weekly_goal: 3, kit: { colors: ["#0c8097"], voice: "warm", audience: "", avoid: "", logo_url: null, font: null }, account_count: 1, pending_count: 1, scheduled_count: 2, created_at: "2026-01-01T00:00:00.000Z", ...over });
export const account = (over: object = {}) => ({ id: 11, brand_id: 3, brand_name: "Café Nube", network: "instagram", name: "Café", username: "cafenube", picture_url: null, status: "active", last_error: null, last_checked_at: null, ...over });
export const post = (over: object = {}) => ({ id: 40, brand_id: 3, brand_name: "Café Nube", brand_timezone: "UTC", revision: 1, post_type: "post", caption: "Cold brew is back", link_url: null, status: "scheduled", scheduled_at: "2030-01-10T10:00:00.000Z", created_by_name: "Olga", created_at: "2026-12-01T00:00:00.000Z", media: [], targets: [{ id: 70, account_id: 11, network: "instagram", account_name: "Café", status: "pending", permalink: null, last_error: null, attempts: 0, published_at: null }], reviews: [], ...over });
