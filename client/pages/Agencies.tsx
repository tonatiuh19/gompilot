import { Check } from "lucide-react";
import { Link } from "react-router-dom";
import { FinalCta } from "@/components/landing/Closing";
import { Reveal } from "@/components/landing/Reveal";
import { PageHero, primaryCta, secondaryCta } from "@/components/pages/PageHero";
import { StepList } from "@/components/pages/StepList";
import { useI18n } from "@/lib/i18n";
import { track } from "@/lib/track";

const brands = ["taqueria.lumbre", "forja.gym", "nube.skin", "casa.clara"];

export default function Agencies() {
  const { t, to } = useI18n();
  const a = t.pages.agencies;

  return (
    <>
      <PageHero eyebrow={a.eyebrow} title={a.title} body={a.body}>
        <Link
          to={to("/signup")}
          onClick={() => track("cta_start_free", { place: "agencies_page" })}
          className={primaryCta}
        >
          {a.primary}
        </Link>
        <Link
          to={to("/pricing")}
          onClick={() => track("cta_agency_plans", { place: "agencies_page" })}
          className={secondaryCta}
        >
          {a.secondary}
        </Link>
      </PageHero>

      <Reveal>
        <section aria-labelledby="brands-title" className="px-5 pb-24">
          <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-2">
            <div>
              <h2
                id="brands-title"
                className="text-balance font-display text-4xl leading-[1.02] tracking-[-0.02em] sm:text-5xl"
              >
                {a.brandsTitle}
              </h2>
              <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
                {a.brandsBody}
              </p>
              <ul className="mt-8 grid gap-3">
                {t.landing.agencies.points.map((point) => (
                  <li key={point} className="flex gap-3">
                    <span className="bg-brand mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-white">
                      <Check size={12} strokeWidth={3} aria-hidden />
                    </span>
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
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
                      {t.landing.agencies.connected}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      </Reveal>

      <Reveal>
        <StepList
          id="week-title"
          title={a.stepsTitle}
          steps={a.steps}
        />
      </Reveal>

      <Reveal>
        <FinalCta />
      </Reveal>
    </>
  );
}
