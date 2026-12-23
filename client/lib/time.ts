/** Brand-timezone helpers. Posts are stored in UTC and always shown in the brand's own timezone. */
export function browserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}
export function timezones(current?: string): string[] {
  const all: string[] = (Intl as any).supportedValuesOf?.("timeZone") ?? [];
  return [...new Set([...(current ? [current] : []), "UTC", ...all])];
}

/** UTC instant → wall-clock { date: YYYY-MM-DD, time: HH:MM } in tz. */
export function toZoned(iso: string | Date, tz: string): { date: string; time: string } {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]),
  );
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}
/** Wall clock in tz → UTC ISO. A time the clock skips in spring moves ahead (02:30 → 03:30), same as the server. */
export function fromZoned(date: string, time: string, tz: string): string {
  const want = Date.parse(`${date}T${time}:00Z`);
  const offset = (at: number) => {
    const z = toZoned(new Date(at), tz);
    return Date.parse(`${z.date}T${z.time}:00Z`) - at;
  };
  let t = want;
  for (let i = 0; i < 2; i++) t = want - offset(t);
  if (t + offset(t) !== want) t = want - offset(t - 3 * 3_600_000);
  return new Date(t).toISOString();
}

const loc = (lang: string) => (lang.startsWith("es") ? "es-MX" : "en-US");
export function formatDate(v: string | null | undefined, lang: string, withTime = false, tz?: string) {
  if (!v) return "–";
  const dateOnly = v.length === 10;
  const d = new Date(dateOnly ? `${v}T12:00:00Z` : v);
  if (Number.isNaN(d.getTime())) return v;
  return d.toLocaleString(loc(lang), { dateStyle: "medium", ...(withTime ? { timeStyle: "short" } : {}), timeZone: dateOnly ? "UTC" : tz });
}
/** 0 = Sunday. */
export const weekdayName = (i: number, lang: string, style: "short" | "long" = "short") => new Date(Date.UTC(2026, 1, 1 + i)).toLocaleDateString(loc(lang), { weekday: style, timeZone: "UTC" });
export const addDays = (date: string, n: number) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
/** The six-week (or one-week) grid of dates around `anchor`, starting on Monday. */
export function calendarDays(anchor: string, view: "month" | "week"): string[] {
  const first = view === "month" ? `${anchor.slice(0, 7)}-01` : anchor;
  const start = addDays(first, -((new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7));
  return Array.from({ length: view === "month" ? 42 : 7 }, (_, i) => addDays(start, i));
}
