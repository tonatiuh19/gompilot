import { combineReducers, configureStore, type UnknownAction } from "@reduxjs/toolkit";
import { forgetAllUnsaved } from "@/lib/unsaved";
import auth, { logout, sessionExpired } from "./slices/authSlice";
import resource from "./slices/resourceSlice";
import wizard, { DRAFT_KEY, clearDraft } from "./slices/wizardSlice";
import { gridReducers } from "./slices/grids";

const combined = combineReducers({ auth, wizard, resource, ...gridReducers });
export type RootState = ReturnType<typeof combined>;

/**
 * Never show one session's or workspace's data in another:
 * - logout → everything resets, including this browser's wizard draft and unsaved work.
 * - a session that expired → data resets, but what the person was writing stays for when they sign in again.
 * - the active workspace changes, however it happens (switch, new workspace, invitation) → data and grid queries reset.
 */
export function rootReducer(state: RootState | undefined, action: UnknownAction): RootState {
  if (state && logout.fulfilled.match(action)) {
    clearDraft();
    forgetAllUnsaved();
    return combined(undefined, action);
  }
  const next = combined(state, action);
  if (!state?.auth?.user) return next;
  const expired = sessionExpired.match(action);
  if (!expired && next.auth.user?.active_tenant_id === state.auth.user.active_tenant_id) return next;
  return { ...combined(undefined, { type: "@@reset" }), auth: next.auth, wizard: next.wizard };
}

export function makeStore(preloadedState?: Partial<RootState>) {
  const store = configureStore({ reducer: rootReducer as any, preloadedState: preloadedState as any });
  let last = (store.getState() as RootState).wizard;
  store.subscribe(() => {
    const w = (store.getState() as RootState).wizard;
    if (w === last) return;
    last = w;
    if (!w.touched) return;
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ step: w.step, data: w.data }));
    } catch {
      /* private mode */
    }
  });
  return store;
}

export const store = makeStore();
export type AppStore = ReturnType<typeof makeStore>;
export type AppDispatch = AppStore["dispatch"];
