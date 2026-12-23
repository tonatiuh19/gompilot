import { Hero } from "@/components/landing/Hero";
import { Reveal } from "@/components/landing/Reveal";
import { Pillars } from "@/components/landing/Pillars";
import { ContentWall } from "@/components/landing/ContentWall";
import { MiniStudio } from "@/components/landing/MiniStudio";
import { WeekTimeline } from "@/components/landing/WeekTimeline";
import { Agencies, ModelStrip } from "@/components/landing/AgenciesAndModels";
import { Faq, FinalCta, PricingTeaser } from "@/components/landing/Closing";
import { useI18n } from "@/lib/i18n";

export default function Index() {
  const { t } = useI18n();

  return (
    <>
      <Hero />
      <Reveal>
        <section aria-label={t.landing.proof.label} className="px-5 py-10">
          <div className="mx-auto max-w-7xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">
              {t.landing.proof.label}
            </p>
            <ul className="mt-4 flex flex-wrap justify-center gap-2.5">
              {t.landing.proof.items.map((item, i) => (
                <li key={item}>
                  <Reveal delay={i * 90}>
                    <span className="glass inline-block rounded-full px-4 py-2 text-sm font-medium transition-transform duration-300 hover:-translate-y-1">
                      {item}
                    </span>
                  </Reveal>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </Reveal>
      <Reveal>
        <Pillars />
      </Reveal>
      <Reveal>
        <ContentWall />
      </Reveal>
      <Reveal>
        <MiniStudio />
      </Reveal>
      <Reveal>
        <WeekTimeline />
      </Reveal>
      <Reveal>
        <Agencies />
      </Reveal>
      <Reveal>
        <ModelStrip />
      </Reveal>
      <Reveal>
        <PricingTeaser />
      </Reveal>
      <Reveal>
        <Faq />
      </Reveal>
      <Reveal>
        <FinalCta />
      </Reveal>
    </>
  );
}
