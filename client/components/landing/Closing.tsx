import { ArrowRight, ChevronDown } from "lucide-react";
import { Link } from "react-router-dom";
import { useI18n } from "@/lib/i18n";
import { track } from "@/lib/track";

export function PricingTeaser() {
  const { t, to } = useI18n();
  const p = t.landing.pricing;

  return (
    <section aria-labelledby="pricing-teaser-title" className="px-5 pb-24">
      <div className="glass mx-auto flex max-w-7xl flex-col items-start gap-6 rounded-3xl p-8 sm:flex-row sm:items-center sm:justify-between sm:p-10">
        <div className="max-w-2xl">
          <h2
            id="pricing-teaser-title"
            className="font-display text-3xl tracking-[-0.02em] sm:text-4xl"
          >
            {p.title}
          </h2>
          <p className="mt-3 leading-relaxed text-muted-foreground">{p.body}</p>
        </div>
        <Link
          to={to("/pricing")}
          onClick={() => track("cta_pricing", { place: "teaser" })}
          className="bg-brand inline-flex h-12 shrink-0 items-center gap-2 rounded-full px-7 text-sm font-bold text-white transition-transform hover:scale-[1.03]"
        >
          {p.cta}
          <ArrowRight size={18} aria-hidden />
        </Link>
      </div>
    </section>
  );
}

export function Faq() {
  const { t } = useI18n();
  const f = t.landing.faq;

  return (
    <section aria-labelledby="faq-title" className="px-5 pb-24">
      <div className="mx-auto max-w-3xl">
        <h2
          id="faq-title"
          className="text-center font-display text-4xl tracking-[-0.02em] sm:text-5xl"
        >
          {f.title}
        </h2>
        <div className="mt-10 grid gap-3">
          {f.items.map((item) => (
            <details key={item.q} className="glass group rounded-2xl p-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-bold">
                {item.q}
                <ChevronDown
                  size={18}
                  aria-hidden
                  className="shrink-0 transition-transform group-open:rotate-180"
                />
              </summary>
              <p className="mt-3 leading-relaxed text-muted-foreground">
                {item.a}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function FinalCta() {
  const { t, to } = useI18n();
  const c = t.landing.finalCta;

  return (
    <section aria-labelledby="final-cta-title" className="px-5 pb-24">
      <div className="bg-brand relative mx-auto max-w-7xl overflow-hidden rounded-[2rem] px-6 py-16 text-center text-white sm:py-20">
        <h2
          id="final-cta-title"
          className="relative text-balance font-display text-4xl leading-[1.02] tracking-[-0.02em] sm:text-6xl"
        >
          {c.title}
        </h2>
        <p className="relative mx-auto mt-4 max-w-xl text-lg text-white/90">
          {c.body}
        </p>
        <div className="relative mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link
            to={to("/signup")}
            onClick={() => track("cta_start_free", { place: "final" })}
            className="inline-flex h-14 items-center justify-center rounded-full bg-white px-8 text-base font-bold text-foreground transition-transform hover:scale-[1.03]"
          >
            {c.primary}
          </Link>
          <Link
            to={to("/pricing")}
            onClick={() => track("cta_pricing", { place: "final" })}
            className="inline-flex h-14 items-center justify-center rounded-full border border-white/50 px-8 text-base font-bold text-white transition-colors hover:bg-white/10"
          >
            {c.secondary}
          </Link>
        </div>
      </div>
    </section>
  );
}
