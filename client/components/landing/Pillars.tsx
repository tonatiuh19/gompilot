import {
  CalendarClock,
  Link2,
  Send,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { SectionHead } from "./SectionHead";

const icons = [Link2, CalendarClock, ShieldCheck, Send, Sparkles, TrendingUp];

export function Pillars() {
  const { t } = useI18n();
  const p = t.landing.pillars;

  return (
    <section aria-labelledby="pillars-title" className="px-5 py-24">
      <div className="mx-auto max-w-7xl">
        <SectionHead id="pillars-title" title={p.title} body={p.body} />
        <ul className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {p.items.map((item, i) => {
            const Icon = icons[i];
            return (
              <li key={item.title} className="glass rounded-3xl p-6">
                <span className="bg-brand grid size-11 place-items-center rounded-2xl text-white">
                  <Icon size={20} aria-hidden />
                </span>
                <h3 className="mt-5 font-display text-2xl">{item.title}</h3>
                <p className="mt-2 leading-relaxed text-muted-foreground">
                  {item.body}
                </p>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
