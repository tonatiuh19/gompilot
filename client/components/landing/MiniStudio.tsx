import { useState } from "react";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { StatusKey } from "./SectionHead";

const stages: StatusKey[] = ["draft", "approved", "scheduled", "published"];

export function MiniStudio() {
  const { t } = useI18n();
  const s = t.landing.studio;
  const [stage, setStage] = useState(0);
  const current = stages[stage];

  return (
    <section
      id="demo"
      aria-labelledby="demo-title"
      className="scroll-mt-24 px-5 py-24"
    >
      <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2">
        <div>
          <h2
            id="demo-title"
            className="mt-5 text-balance font-display text-4xl leading-[1.02] tracking-[-0.02em] sm:text-5xl"
          >
            {s.title}
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
            {s.body}
          </p>
        </div>

        <div className="glass rounded-3xl p-6 sm:p-8">
          <ol aria-label={s.stepsLabel} className="flex flex-wrap gap-2">
            {stages.map((key, i) => (
              <li
                key={key}
                aria-current={i === stage ? "step" : undefined}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-bold transition-colors",
                  i <= stage
                    ? "bg-brand text-white"
                    : "bg-muted text-muted-foreground",
                )}
              >
                {t.landing.status[key]}
              </li>
            ))}
          </ol>

          <div className="mt-5 flex items-start gap-3 rounded-2xl border bg-card p-4">
            <span className="bg-brand grid size-10 shrink-0 place-items-center rounded-full text-xs font-bold text-white">
              TL
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold">taqueria.lumbre</p>
              <p className="mt-1 text-sm leading-relaxed">
                <span className="sr-only">{s.captionLabel}: </span>
                {s.caption}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setStage((stage + 1) % stages.length)}
            className="bg-brand mt-5 inline-flex h-12 items-center justify-center rounded-full px-7 text-sm font-bold text-white transition-transform hover:scale-[1.03]"
          >
            {s.actions[current]}
          </button>
          <p className="mt-4 text-xs text-muted-foreground">{s.note}</p>
        </div>
      </div>
    </section>
  );
}
