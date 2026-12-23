/** Content calendar: month, week and list. Drag a post to another day (its time stays), or pick a date from the list view (keyboard and touch). */
import { useMemo, useState, type DragEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { CalendarClock, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { tenantCan, type PostRow } from "@shared/api";
import { EmptyState, ErrorNote, Field, PageHeader, Spinner } from "@/components/kit";
import { Modal } from "@/components/portal/Modal";
import { BrandFilter, TypeIcon } from "@/components/social/bits";
import { Button } from "@/components/ui/button";
import { addDays, browserTimezone, calendarDays, fromZoned, toZoned, weekdayName } from "@/lib/time";
import { useBrands, useMembership, useResource, useSend } from "@/store/useResource";
import { PostLine } from "./Dashboard";

type View = "month" | "week" | "list";
const MOVABLE = ["draft", "pending_approval", "scheduled"];

export default function Calendar() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const role = useMembership()?.role;
  const canWrite = tenantCan(role, "posts.write");
  const { brands } = useBrands();
  const [view, setView] = useState<View>(() => (typeof window !== "undefined" && window.matchMedia?.("(max-width: 700px)").matches ? "list" : "month"));
  const [brand, setBrand] = useState("all");
  // "Today" where the brand is, not where this computer is.
  const zone = (brands.find((b) => String(b.id) === brand) ?? brands[0])?.timezone ?? browserTimezone();
  const today = toZoned(new Date(), zone).date;
  const [picked, setAnchor] = useState<string | null>(null);
  const anchor = picked ?? today;
  const [moving, setMoving] = useState<{ post: PostRow; date: string; time: string } | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const days = useMemo(() => calendarDays(anchor, view === "week" ? "week" : "month"), [anchor, view]);
  // A day's margin on each side covers brands in other timezones.
  const params = useMemo(() => ({ from: `${addDays(days[0], -1)}T00:00:00Z`, to: `${addDays(days[days.length - 1], 2)}T00:00:00Z`, brand: brand === "all" ? undefined : brand }), [days, brand]);
  const { data, loading, error, reload } = useResource<{ items: PostRow[] }>("/app/calendar", params);
  const { run, busy, error: moveErr } = useSend();
  const byDay = useMemo(() => {
    const m = new Map<string, Array<PostRow & { time: string }>>();
    for (const p of data?.items ?? []) {
      if (!p.scheduled_at) continue;
      const z = toZoned(p.scheduled_at, p.brand_timezone);
      m.set(z.date, [...(m.get(z.date) ?? []), { ...p, time: z.time }]);
    }
    return m;
  }, [data]);
  const move = async (id: number, day: string) => {
    const p = data?.items.find((x) => x.id === id);
    if (!p?.scheduled_at) return;
    const z = toZoned(p.scheduled_at, p.brand_timezone);
    if (z.date === day) return;
    await run("patch", `/app/posts/${id}/schedule`, { scheduled_at: fromZoned(day, z.time, p.brand_timezone) });
    void reload();
  };
  const openMove = (p: PostRow) => setMoving({ post: p, ...toZoned(p.scheduled_at!, p.brand_timezone) });
  const saveMove = async () => {
    if (!moving?.date || !moving.time) return;
    if (await run("patch", `/app/posts/${moving.post.id}/schedule`, { scheduled_at: fromZoned(moving.date, moving.time, moving.post.brand_timezone) })) setMoving(null);
    void reload();
  };
  const step = (n: number) => setAnchor(view === "week" ? addDays(anchor, 7 * n) : new Date(Date.UTC(Number(anchor.slice(0, 4)), Number(anchor.slice(5, 7)) - 1 + n, 1)).toISOString().slice(0, 10));
  const inMonth = (d: string) => view === "week" || d.slice(0, 7) === anchor.slice(0, 7);
  const listed = days.filter((d) => inMonth(d) && byDay.has(d));
  const title = new Date(`${view === "week" ? days[0] : anchor}T12:00:00Z`).toLocaleDateString(i18n.language.startsWith("es") ? "es-MX" : "en-US", { month: "long", year: "numeric", timeZone: "UTC" });

  return (
    <div className="portal-page">
      <PageHeader title={t("nav.calendar")} subtitle={t(canWrite ? "calendar.sub" : "calendar.subRead")} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button variant="outline" size="icon" onClick={() => step(-1)} aria-label={t("common.prev")}><ChevronLeft /></Button>
        <strong className="min-w-36 text-center capitalize" aria-live="polite">{title}</strong>
        <Button variant="outline" size="icon" onClick={() => step(1)} aria-label={t("common.next")}><ChevronRight /></Button>
        <Button variant="outline" onClick={() => setAnchor(null)}>{t("calendar.today")}</Button>
        <div className="gp-seg" role="radiogroup" aria-label={t("calendar.view")}>
          {(["month", "week", "list"] as const).map((v) => <button key={v} type="button" role="radio" aria-checked={view === v} className={view === v ? "is-on" : ""} onClick={() => setView(v)}>{t(`calendar.${v}`)}</button>)}
        </div>
        <BrandFilter brands={brands} value={brand} onChange={setBrand} />
        {loading ? <Spinner /> : null}
      </div>
      <ErrorNote error={moveErr ?? error} onRetry={error ? () => void reload() : undefined} />
      {view === "list" ? (
        listed.length ? (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
            {listed.map((d) => (
              <section key={d}>
                <h2 className="mb-1 text-sm font-bold capitalize">{weekdayName(new Date(`${d}T00:00:00Z`).getUTCDay(), i18n.language, "long")} {Number(d.slice(8))}</h2>
                <div className="gp-card p-1">{byDay.get(d)!.map((p) => (
                  <div key={p.id} className="flex items-center gap-1">
                    <div className="min-w-0 flex-1"><PostLine post={p} /></div>
                    {canWrite && MOVABLE.includes(p.status) ? <button type="button" className="pf-icon-btn shrink-0" aria-label={t("calendar.moveN", { name: p.caption.slice(0, 60) || t("posts.noCaption") })} onClick={() => openMove(p)}><CalendarClock size={16} /></button> : null}
                  </div>
                ))}</div>
              </section>
            ))}
          </div>
        ) : loading ? null : <EmptyState title={t("calendar.empty")} body={t("calendar.emptyBody")} />
      ) : (
        <div className="table-scroll">
          <div className="gp-cal min-w-[640px]" data-testid="calendar">
            {Array.from({ length: 7 }, (_, i) => <div key={i} className="gp-cal-head">{weekdayName((i + 1) % 7, i18n.language)}</div>)}
            {days.map((d) => (
              <div
                key={d}
                data-day={d}
                className={`gp-cal-day${view === "week" ? " is-week" : ""}${inMonth(d) ? "" : " is-out"}${over === d ? " is-over" : ""}`}
                onDragOver={(e: DragEvent) => { if (canWrite && d >= today) { e.preventDefault(); setOver(d); } }}
                onDragLeave={() => setOver(null)}
                onDrop={(e: DragEvent) => { e.preventDefault(); setOver(null); void move(Number(e.dataTransfer.getData("text/plain")), d); }}
              >
                <div className="flex items-center justify-between">
                  <span className={`gp-cal-num${d === today ? " is-today" : ""}`}>{Number(d.slice(8))}</span>
                  {canWrite && d >= today ? <button type="button" className="grid size-6 place-items-center rounded-full text-muted-foreground hover:bg-muted" aria-label={t("calendar.addOn", { day: d })} onClick={() => navigate(`/app/posts/new?date=${d}${brand !== "all" ? `&brand=${brand}` : ""}`)}><Plus size={14} /></button> : null}
                </div>
                {(byDay.get(d) ?? []).slice(0, view === "week" ? 20 : 3).map((p) => (
                  <Link key={p.id} to={`/app/posts/${p.id}`} className={`gp-cal-post gp-tone-${p.status}`} draggable={canWrite && MOVABLE.includes(p.status)} onDragStart={(e) => e.dataTransfer.setData("text/plain", String(p.id))} title={`${p.brand_name} · ${t(`status.${p.status}`)}`}>
                    <TypeIcon type={p.post_type} size={12} />
                    <span className="truncate"><strong>{p.time}</strong> {p.caption || t("posts.noCaption")}</span>
                    <span className="sr-only">{t(`status.${p.status}`)}</span>
                  </Link>
                ))}
                {view === "month" && (byDay.get(d)?.length ?? 0) > 3 ? <button type="button" className="gp-link-btn text-xs" onClick={() => { setAnchor(d); setView("week"); }}>{t("calendar.more", { n: byDay.get(d)!.length - 3 })}</button> : null}
              </div>
            ))}
          </div>
        </div>
      )}
      <Modal open={Boolean(moving)} titleKey="calendar.moveTitle" onClose={() => setMoving(null)}>
        {moving ? (
          <div className="gp-form">
            <p className="gp-muted truncate text-sm">{moving.post.caption || t("posts.noCaption")}</p>
            <div className="gp-form-grid grid gap-3">
              <Field label={t("editor.date")}><input type="date" min={today} value={moving.date} onChange={(e) => setMoving({ ...moving, date: e.target.value })} /></Field>
              <Field label={t("editor.time")}><input type="time" value={moving.time} onChange={(e) => setMoving({ ...moving, time: e.target.value })} /></Field>
            </div>
            <p className="gp-muted text-xs">{t("editor.tz", { tz: moving.post.brand_timezone })}</p>
            <ErrorNote error={moveErr} />
            <Button className="gp-btn-primary" disabled={busy} onClick={() => void saveMove()}>{t("calendar.move")}</Button>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
