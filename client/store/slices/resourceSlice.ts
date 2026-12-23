/**
 * Non-grid data. `load` caches GET responses by key; `send` runs a mutation. Pages use the hooks in
 * @/store/useResource, so no component touches axios and every request goes through createApiThunk.
 */
import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { put } from "@vercel/blob/client";
import type { MediaRow } from "@shared/api";
import { api } from "@/lib/api";
import { createApiThunk } from "@/lib/portalThunk";
import { prepareImage } from "@/lib/image";

export type Params = Record<string, string | number | undefined>;
/** `get` is for one-off reads that act (an OAuth link), which must never come from the cache. */
export type Method = "get" | "post" | "put" | "patch" | "delete";
export const resourceKey = (url: string, params?: Params) => (params ? `${url}?${JSON.stringify(params)}` : url);

export const load = createApiThunk("resource/load", async (a: { url: string; params?: Params }) => (await api.get<unknown>(a.url, a.params ? { params: a.params } : undefined)).data);
export const send = createApiThunk("resource/send", async (a: { method: Method; url: string; body?: unknown }) => (a.method === "delete" || a.method === "get" ? await api[a.method]<any>(a.url) : await api[a.method]<any>(a.url, a.body)).data);

/** Browser → Blob storage directly (serverless bodies are capped), then register the file in the brand's library. */
export const uploadMedia = createApiThunk("resource/uploadMedia", async (a: { brandId: number; file: File; source?: "upload" | "studio" }): Promise<MediaRow> => {
  const file = a.file.type.startsWith("image/") ? await prepareImage(a.file) : a.file;
  const { token, pathname } = (await api.post<{ token: string; pathname: string }>("/app/media/token", { brand_id: a.brandId, filename: file.name, content_type: file.type, size: file.size })).data;
  const blob = await put(pathname, file, { access: "public", token, contentType: file.type, multipart: file.size > 20 * 1024 * 1024 });
  return (await api.post<{ item: MediaRow }>("/app/media", { brand_id: a.brandId, url: blob.url, filename: file.name, mime_type: file.type, size_bytes: file.size, source: a.source ?? "upload" })).data.item;
});

export interface Entry {
  data: unknown;
  loading: boolean;
  error: string | null;
  req: string | null;
  /** Id of the request that brought `data`. */
  from?: string;
}
type State = Record<string, Entry>;

const slice = createSlice({
  name: "resource",
  initialState: {} as State,
  reducers: {
    /** Replace a cached response locally (e.g. after a mutation returned the new row). */
    setResource(s, a: PayloadAction<{ key: string; data: unknown }>) {
      s[a.payload.key] = { data: a.payload.data, loading: false, error: null, req: null };
    },
  },
  extraReducers: (b) => {
    b.addCase(load.pending, (s, a) => {
      const k = resourceKey(a.meta.arg.url, a.meta.arg.params);
      s[k] = { data: s[k]?.data, from: s[k]?.from, loading: true, error: null, req: a.meta.requestId };
    })
      .addCase(load.fulfilled, (s, a) => {
        const k = resourceKey(a.meta.arg.url, a.meta.arg.params);
        if (s[k]?.req === a.meta.requestId) s[k] = { data: a.payload, from: a.meta.requestId, loading: false, error: null, req: null };
      })
      .addCase(load.rejected, (s, a) => {
        const k = resourceKey(a.meta.arg.url, a.meta.arg.params);
        if (s[k]?.req === a.meta.requestId) s[k] = { data: s[k].data, from: s[k].from, loading: false, error: a.payload ?? "errors.server", req: null };
      });
  },
});
export const { setResource } = slice.actions;
export default slice.reducer;
