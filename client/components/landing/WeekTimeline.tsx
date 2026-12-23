import { useI18n } from "@/lib/i18n";
import { SectionHead, type StatusKey } from "./SectionHead";

export function WeekTimeline() {
  const { t } = useI18n();
  const w = t.landing.timeline;

  return (
    <section aria-labelledby="timeline-title" className="px-5 py-24">
      <div className="mx-auto max-w-7xl">
        <SectionHead id="timeline-title" title={w.title} body={w.body} />
        <div className="mt-14 grid gap-3 md:grid-cols-7">
          {w.days.map((day, dayIndex) => (
            <div
              key={day}
              className="glass rounded-2xl p-3"
              aria-labelledby={`day-${dayIndex}`}
            >
              <h3
                id={`day-${dayIndex}`}
                className="text-xs font-bold uppercase tracking-wide text-muted-foreground"
              >
                {day}
              </h3>
              <ul className="mt-3 grid gap-2">
                {w.posts
                  .filter((post) => post.day === dayIndex)
                  .map((post) => (
                    <li
                      key={`${post.day}-${post.time}`}
                      className="rounded-xl border bg-card p-2.5 text-xs shadow-sm"
                    >
                      <p className="font-bold text-brand">{post.time}</p>
                      <p className="mt-1 leading-snug">{post.text}</p>
                      <p className="mt-1 text-muted-foreground">{post.brand}</p>
                      <p className="mt-2 font-bold text-success">
                        {t.landing.status[post.status as StatusKey]}
                      </p>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
