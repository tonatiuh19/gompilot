/**
 * Work in progress, kept in this browser tab: an expired session, Back, a reload or a tap on another link never loses it.
 * A copy only comes back for the same person, document and version. Logging out removes every copy.
 */
import { useEffect } from "react";
import { useAppSelector } from "@/store/hooks";

const PREFIX = "gp_unsaved:";

export function readUnsaved<T>(key: string, version: number): T | null {
  try {
    const d = JSON.parse(sessionStorage.getItem(PREFIX + key) ?? "null") as { version: number; value: T } | null;
    if (d && d.version === version) return d.value;
    // Saved on an older version of the document: putting it back would undo what someone else did.
    if (d) sessionStorage.removeItem(PREFIX + key);
  } catch {
    /* private mode */
  }
  return null;
}
export function forgetUnsaved(key: string) {
  try {
    sessionStorage.removeItem(PREFIX + key);
  } catch {
    /* private mode */
  }
}
export function forgetAllUnsaved() {
  try {
    for (const k of Object.keys(sessionStorage)) if (k.startsWith(PREFIX)) sessionStorage.removeItem(k);
  } catch {
    /* private mode */
  }
}
/** Key for a document of the signed-in person in the active workspace. */
export function useUnsavedKey(doc: string) {
  return useAppSelector((s) => `${s.auth.user?.id ?? 0}:${s.auth.user?.active_tenant_id ?? 0}:${doc}`);
}
/** Keeps `value` while `dirty`; forgets it once it's saved or undone. */
export function useKeepUnsaved(key: string, version: number, value: unknown, dirty: boolean) {
  const json = dirty ? JSON.stringify({ version, value }) : null;
  useEffect(() => {
    try {
      if (json) sessionStorage.setItem(PREFIX + key, json);
      else sessionStorage.removeItem(PREFIX + key);
    } catch {
      /* private mode or full */
    }
  }, [key, json]);
}
