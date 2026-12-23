import { useCallback, useEffect, useRef, useState } from "react";
import type { BrandRow } from "@shared/api";
import { useAppDispatch, useAppSelector } from "./hooks";
import { load, resourceKey, send, type Method, type Params } from "./slices/resourceSlice";

/**
 * Load a GET endpoint into the store and keep showing the last data while it refreshes. Pass null to skip.
 * `fresh` is the same data, but only once it was read after this page opened: use it for anything people edit, or an old
 * copy would be saved over someone else's newer work.
 */
export function useResource<T>(url: string | null, params?: Params) {
  const dispatch = useAppDispatch();
  const key = url ? resourceKey(url, params) : "";
  const entry = useAppSelector((s) => (key ? s.resource[key] : undefined));
  const reload = useCallback(() => (url ? dispatch(load({ url, params })) : Promise.resolve(undefined)), [dispatch, key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    void reload();
  }, [reload]);
  // The store was emptied under a page that stays open (workspace switch, sign-out): ask again.
  const seen = useRef("");
  useEffect(() => {
    if (entry) seen.current = key;
    else if (key && seen.current === key) {
      seen.current = "";
      void reload();
    }
  }, [entry, key, reload]);
  const opened = useRef({ key: "", from: undefined as string | undefined });
  if (opened.current.key !== key) opened.current = { key, from: entry?.from };
  const fresh = entry?.from && entry.from !== opened.current.from ? (entry.data as T) : undefined;
  return { data: entry?.data as T | undefined, fresh, loading: Boolean(url) && (entry?.loading ?? true), error: entry?.error ?? null, reload };
}

/** Run mutations. Resolves to the response, or null after storing the error key for <ErrorNote>. */
export function useSend() {
  const dispatch = useAppDispatch();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = useCallback(
    async <T = any,>(method: Method, url: string, body?: unknown): Promise<T | null> => {
      setBusy(true);
      setError(null);
      const r = await dispatch(send({ method, url, body }));
      setBusy(false);
      if (send.fulfilled.match(r)) return (r.payload ?? {}) as T;
      setError(r.payload ?? "errors.server");
      return null;
    },
    [dispatch],
  );
  return { run, busy, error, setError };
}

export function useBrands() {
  const r = useResource<{ items: BrandRow[] }>("/app/brands");
  const all = r.data?.items ?? [];
  return { ...r, all, brands: all.filter((b) => b.status === "active") };
}
/** The signed-in user's role in the active workspace. */
export function useMembership() {
  const u = useAppSelector((s) => s.auth.user);
  return u?.memberships.find((m) => m.tenant_id === u.active_tenant_id) ?? null;
}
