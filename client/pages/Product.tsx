import { Check } from "lucide-react";
import { Link } from "react-router-dom";
import { FinalCta } from "@/components/landing/Closing";
import { Pillars } from "@/components/landing/Pillars";
import { Reveal } from "@/components/landing/Reveal";
import { PageHero, primaryCta, secondaryCta } from "@/components/pages/PageHero";
import { StepList } from "@/components/pages/StepList";
import { useI18n } from "@/lib/i18n";
import { track } from "@/lib/track";

export default function Product() {
  const { t, to } = useI18n();
  const p = t.pages.product;

  return (
    <>
      <PageHero eyebrow={p.eyebrow} title={p.title} body={p.body}>
        <Link
          to={to("/signup")}
          onClick={() => track("cta_start_free", { place: "product" })}
          className={primaryCta}
        >
          {p.primary}
        </Link>
        <Link
          to={to("/pricing")}
          onClick={() => track("cta_pricing", { place: "product" })}
          className={secondaryCta}
        >
          {p.secondary}
        </Link>
      </PageHero>

      <Reveal>
        <StepList
          id="workflow-title"
          title={p.workflowTitle}
          body={p.workflowBody}
          steps={p.steps}
        />
      </Reveal>

      <Reveal>
        <Pillars />
      </Reveal>

      <Reveal>
        <section aria-labelledby="channels-title" className="px-5 pb-24">
          <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-2">
            <div>
              <h2
                id="channels-title"
                className="text-balance font-display text-4xl leading-[1.02] tracking-[-0.02em] sm:text-5xl"
              >
                {p.channelsTitle}
              </h2>
              <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
                {p.channelsBody}
              </p>
            </div>
            <ul className="grid gap-4">
              {p.channels.map((channel) => (
                <li key={channel.name} className="glass flex gap-4 rounded-3xl p-6">
                  <span className="bg-brand mt-1 grid size-6 shrink-0 place-items-center rounded-full text-white">
                    <Check size={14} strokeWidth={3} aria-hidden />
                  </span>
                  <div>
                    <h3 className="font-display text-2xl">{channel.name}</h3>
                    <p className="mt-2 text-muted-foreground">{channel.body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </Reveal>

      <Reveal>
        <FinalCta />
      </Reveal>
    </>
  );
}
