/** Design document logic with no canvas in it: history, layer edits and templates. */
import { DESIGN_SIZES, type DesignDoc, type DesignFormat, type DesignLayer } from "@shared/api";

export const FONTS = ["Satoshi", "Cabinet Grotesk", "Georgia", "Courier New", "Trebuchet MS"];
/** Stories and reels: Meta's UI covers these bands, so keep text out of them. */
export const SAFE = { top: 250, bottom: 340, side: 60 };
const uid = () => Math.random().toString(36).slice(2, 10);

export interface History {
  past: DesignDoc[];
  doc: DesignDoc;
  future: DesignDoc[];
}
export type Action = { type: "set"; doc: DesignDoc } | { type: "undo" } | { type: "redo" } | { type: "load"; doc: DesignDoc };
export function history(h: History, a: Action): History {
  switch (a.type) {
    case "load":
      return { past: [], doc: a.doc, future: [] };
    case "set":
      return { past: [...h.past, h.doc].slice(-50), doc: a.doc, future: [] };
    case "undo":
      return h.past.length ? { past: h.past.slice(0, -1), doc: h.past[h.past.length - 1], future: [h.doc, ...h.future] } : h;
    case "redo":
      return h.future.length ? { past: [...h.past, h.doc], doc: h.future[0], future: h.future.slice(1) } : h;
  }
}

export const patchLayer = (d: DesignDoc, id: string, patch: Partial<DesignLayer>): DesignDoc => ({ ...d, layers: d.layers.map((l) => (l.id === id ? ({ ...l, ...patch } as DesignLayer) : l)) });
export const removeLayer = (d: DesignDoc, id: string): DesignDoc => ({ ...d, layers: d.layers.filter((l) => l.id !== id) });
export function moveLayer(d: DesignDoc, id: string, by: 1 | -1): DesignDoc {
  const i = d.layers.findIndex((l) => l.id === id);
  const j = i + by;
  if (i < 0 || j < 0 || j >= d.layers.length) return d;
  const layers = [...d.layers];
  [layers[i], layers[j]] = [layers[j], layers[i]];
  return { ...d, layers };
}
export function duplicateLayer(d: DesignDoc, id: string): { doc: DesignDoc; id: string } {
  const l = d.layers.find((x) => x.id === id);
  if (!l) return { doc: d, id };
  const copy = { ...l, id: uid(), x: l.x + 40, y: l.y + 40 };
  return { doc: { ...d, layers: [...d.layers, copy] }, id: copy.id };
}
/** Change format keeping every layer inside: centred horizontally, scaled vertically by position. */
export function resizeDoc(d: DesignDoc, format: DesignFormat): DesignDoc {
  const k = DESIGN_SIZES[format].h / DESIGN_SIZES[d.format].h;
  const from = DESIGN_SIZES[d.format];
  const to = DESIGN_SIZES[format];
  return {
    ...d,
    format,
    layers: d.layers.map((l) => {
      const full = l.type !== "text" && l.width >= from.w && l.height >= from.h;
      return full ? { ...l, x: 0, y: 0, width: to.w, height: to.h } : { ...l, y: Math.round(l.y * k) };
    }),
  };
}

export const textLayer = (o: Partial<Extract<DesignLayer, { type: "text" }>> = {}): DesignLayer => ({ id: uid(), type: "text", x: 90, y: 400, width: 900, rotation: 0, text: "Text", fontSize: 96, fontFamily: "Cabinet Grotesk", bold: true, align: "left", fill: "#111133", ...o });
export const shapeLayer = (type: "rect" | "ellipse", fill: string, o: object = {}): DesignLayer => ({ id: uid(), type, x: 240, y: 400, width: 600, height: 360, rotation: 0, fill, opacity: 1, radius: type === "rect" ? 32 : 0, ...o });
export const imageLayer = (src: string, width: number, height: number, o: object = {}): DesignLayer => ({ id: uid(), type: "image", x: 0, y: 0, width, height, rotation: 0, src, opacity: 1, ...o });

/** Black or white, whichever reads better on `hex` (WCAG luminance). */
export function inkOn(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? "#111133" : "#ffffff";
}
export const TEMPLATES = ["blank", "headline", "offer", "quote"] as const;
export type TemplateKey = (typeof TEMPLATES)[number];
export function fromTemplate(key: TemplateKey, format: DesignFormat, colors: string[], text: { headline: string; body: string; offer: string; quote: string; brand: string }): DesignDoc {
  const { h } = DESIGN_SIZES[format];
  const main = colors[0] ?? "#0c8097";
  const second = colors[1] ?? "#f5269b";
  const ink = inkOn(main);
  switch (key) {
    case "blank":
      return { format, background: "#ffffff", layers: [] };
    case "headline":
      return { format, background: main, layers: [shapeLayer("ellipse", second, { x: 620, y: h - 520, width: 760, height: 760, opacity: 0.9 }), textLayer({ text: text.headline, y: h * 0.28, fontSize: 124, fill: ink }), textLayer({ text: text.body, y: h * 0.28 + 400, width: 700, fontSize: 46, bold: false, fontFamily: "Satoshi", fill: ink })] };
    case "offer":
      return { format, background: "#ffffff", layers: [shapeLayer("rect", main, { x: 70, y: h * 0.2, width: 940, height: h * 0.6, radius: 60 }), textLayer({ text: text.offer, y: h * 0.32, x: 90, fontSize: 200, align: "center", fill: ink }), textLayer({ text: text.body, y: h * 0.62, fontSize: 52, bold: false, align: "center", fontFamily: "Satoshi", fill: ink })] };
    case "quote":
      return { format, background: "#ffffff", layers: [shapeLayer("rect", second, { x: 90, y: h * 0.24, width: 140, height: 18, radius: 9 }), textLayer({ text: text.quote, y: h * 0.29, fontSize: 84, fill: "#111133" }), textLayer({ text: text.brand, y: h * 0.78, fontSize: 44, bold: false, fontFamily: "Satoshi", fill: main })] };
  }
}
