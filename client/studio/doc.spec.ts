import { describe, expect, it } from "vitest";
import { DESIGN_SIZES } from "../../shared/api";
import { TEMPLATES, duplicateLayer, fromTemplate, history, imageLayer, inkOn, moveLayer, patchLayer, removeLayer, resizeDoc, textLayer } from "./doc";
import { calendarDays, fromZoned, toZoned } from "../lib/time";

const blank = fromTemplate("blank", "square", [], { headline: "", body: "", offer: "", quote: "", brand: "" });
describe("design document", () => {
  it("undoes, redoes, and drops the redo branch after a new change", () => {
    const a = { ...blank, background: "#aaaaaa" };
    const b = { ...blank, background: "#bbbbbb" };
    let h = history({ past: [], doc: blank, future: [] }, { type: "set", doc: a });
    h = history(h, { type: "undo" });
    expect(h.doc).toBe(blank);
    expect(history(h, { type: "redo" }).doc).toBe(a);
    h = history(h, { type: "set", doc: b });
    expect(history(h, { type: "redo" })).toBe(h);
    expect(history({ past: [], doc: blank, future: [] }, { type: "undo" }).doc).toBe(blank);
  });
  it("edits layers without touching the others", () => {
    const [x, y] = [textLayer(), textLayer()];
    const d = { ...blank, layers: [x, y] };
    expect(patchLayer(d, x.id, { x: 5 }).layers).toEqual([{ ...x, x: 5 }, y]);
    expect(moveLayer(d, x.id, 1).layers.map((l) => l.id)).toEqual([y.id, x.id]);
    expect(moveLayer(d, x.id, -1)).toBe(d);
    expect(removeLayer(d, x.id).layers).toEqual([y]);
    expect(duplicateLayer(d, x.id).doc.layers).toHaveLength(3);
  });
  it("keeps full-bleed images full and layers inside when the format changes", () => {
    const d = { ...blank, layers: [imageLayer("u", 1080, 1080), textLayer({ y: 1000 })] };
    const s = resizeDoc(d, "story");
    expect(s.layers[0]).toMatchObject({ width: 1080, height: 1920 });
    expect(resizeDoc(s, "square").layers[1].y).toBeLessThan(1080);
  });
  it("templates fit every format and stay readable", () => {
    for (const f of ["square", "portrait", "story"] as const)
      for (const k of TEMPLATES) for (const l of fromTemplate(k, f, ["#ffee00"], { headline: "h", body: "b", offer: "o", quote: "q", brand: "x" }).layers) expect(l.y).toBeLessThan(DESIGN_SIZES[f].h);
    expect([inkOn("#ffee00"), inkOn("#0c4050")]).toEqual(["#111133", "#ffffff"]);
  });
});
describe("time", () => {
  it("round-trips brand wall time, also around DST", () => {
    for (const [d, t, z] of [["2026-03-08", "09:00", "America/New_York"], ["2026-11-01", "09:00", "America/New_York"], ["2026-12-24", "18:30", "America/Mexico_City"], ["2026-06-01", "00:15", "Asia/Kolkata"]]) expect(toZoned(fromZoned(d, t, z), z)).toEqual({ date: d, time: t });
  });
  it("calendars start on Monday", () => {
    expect(calendarDays("2026-12-22", "month")).toHaveLength(42);
    expect(calendarDays("2026-12-22", "month")[0]).toBe("2026-11-30");
    expect(calendarDays("2026-12-27", "week")[0]).toBe("2026-12-21");
  });
});
