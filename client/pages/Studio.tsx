import { Image, Type, Video } from "lucide-react";
import { Link } from "react-router-dom";
import { FinalCta } from "@/components/landing/Closing";
import { Reveal } from "@/components/landing/Reveal";
import { SectionHead } from "@/components/landing/SectionHead";
import { PageHero, primaryCta, secondaryCta } from "@/components/pages/PageHero";
import { StepList } from "@/components/pages/StepList";
import { useI18n } from "@/lib/i18n";
import { track } from "@/lib/track";

const icons = [Image, Video, Type];

export default function Studio() {
  const { t, to } = useI18n();
  const s = t.pages.studio;

  return (
    <>
      <PageHero eyebrow={s.eyebrow} title={s.title} body={s.body}>
        <Link
          to={to("/signup")}
          onClick={() => track("cta_start_free", { place: "studio" })}
          className={primaryCta}
        >
          {s.primary}
        </Link>
        <a href="#approval" className={secondaryCta}>
          {s.secondary}
        </a>
      </PageHero>

      <Reveal>
        <section aria-labelledby="capabilities-title" className="px-5 pb-24">
          <div className="mx-auto max-w-7xl">
            <SectionHead
              id="capabilities-title"
              title={s.capabilitiesTitle}
              body={s.capabilitiesBody}
            />
            <ul className="mt-14 grid gap-4 md:grid-cols-3">
              {s.capabilities.map((item, i) => {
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
      </Reveal>

      <Reveal>
        <StepList
          id="approval"
          title={s.flowTitle}
          body={s.flowBody}
          steps={s.steps}
        />
      </Reveal>

      <Reveal>
        <p className="mx-auto mb-24 max-w-2xl px-5 text-center text-sm text-muted-foreground">
          {s.note}
        </p>
      </Reveal>

      <Reveal>
        <FinalCta />
      </Reveal>
    </>
  );
}
