import { ArrowRight, Check } from "lucide-react";
import { Link } from "react-router-dom";
import { useI18n } from "@/lib/i18n";
import { track } from "@/lib/track";
import { SectionHead } from "./SectionHead";

const brands = ["taqueria.lumbre", "forja.gym", "nube.skin", "casa.clara"];

export function Agencies() {
  const { t, to } = useI18n();
  const a = t.landing.agencies;

  return (
    <section aria-labelledby="agencies-title" className="px-5 py-24">
      <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-2">
        <div>
          <h2
            id="agencies-title"
            className="text-balance font-display text-4xl leading-[1.02] tracking-[-0.02em] sm:text-5xl"
          >
            {a.title}
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
            {a.body}
          </p>
          <ul className="mt-8 grid gap-3">
            {a.points.map((point) => (
              <li key={point} className="flex gap-3">
                <span className="bg-brand mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-white">
                  <Check size={12} strokeWidth={3} aria-hidden />
                </span>
                <span>{point}</span>
              </li>
            ))}
          </ul>
          <Link
            to={to("/agencies")}
            onClick={() => track("cta_agency_plans", { place: "agencies" })}
            className="mt-8 inline-flex items-center gap-2 font-bold text-brand"
          >
            {a.cta}
            <ArrowRight size={18} aria-hidden />
          </Link>
        </div>

        <div className="glass rounded-3xl p-6 sm:p-8">
          <ul className="grid gap-3">
            {brands.map((brand) => (
              <li
                key={brand}
                className="flex items-center justify-between rounded-2xl border bg-card px-4 py-3"
              >
                <span className="flex items-center gap-3">
                  <span className="bg-brand grid size-9 place-items-center rounded-full text-[10px] font-bold text-white">
                    {brand.slice(0, 2).toUpperCase()}
                  </span>
                  <span className="font-bold">{brand}</span>
                </span>
                <span className="flex items-center gap-1.5 text-xs font-bold text-success">
                  <span aria-hidden className="size-1.5 rounded-full bg-success" />
                  {a.connected}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

export function ModelStrip() {
  const { t } = useI18n();
  const m = t.landing.models;

  return (
    <section aria-labelledby="models-title" className="px-5 pb-24">
      <div className="mx-auto max-w-7xl">
        <SectionHead id="models-title" title={m.title} body={m.body} />
        <ul className="mt-12 grid gap-4 sm:grid-cols-3">
          {m.items.map((item) => (
            <li key={item.name} className="glass rounded-3xl p-6">
              <p className="font-display text-2xl">{item.name}</p>
              <p className="mt-2 text-muted-foreground">{item.kind}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
