import { Check, ChevronDown } from "lucide-react";
import { Link } from "react-router-dom";
import { FinalCta } from "@/components/landing/Closing";
import { Reveal } from "@/components/landing/Reveal";
import { PageHero } from "@/components/pages/PageHero";
import { useI18n } from "@/lib/i18n";
import { track } from "@/lib/track";
import { planIds, planPrices, type PlanId } from "@/lib/plans";
import { cn } from "@/lib/utils";

const featured: PlanId = "pro";

export default function Pricing() {
  const { t, to, locale } = useI18n();
  const p = t.pages.pricing;
  const money = new Intl.NumberFormat(locale === "es" ? "es-MX" : "en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });

  return (
    <>
      <PageHero eyebrow={p.eyebrow} title={p.title} body={p.body} />

      <Reveal>
        <section aria-label={p.plansLabel} className="px-5 pb-24">
          <ul className="mx-auto grid max-w-6xl gap-5 lg:grid-cols-3">
            {planIds.map((id) => {
              const plan = p.plans[id];
              const isFeatured = id === featured;
              return (
                <li
                  key={id}
                  className={cn(
                    "glass relative flex flex-col rounded-3xl p-7",
                    isFeatured && "border-2 border-brand",
                  )}
                >
                  {isFeatured && (
                    <span className="bg-brand absolute right-6 top-6 rounded-full px-3 py-1 text-xs font-bold text-white">
                      {p.popular}
                    </span>
                  )}
                  <h2 className="font-display text-3xl">{plan.name}</h2>
                  <p className="mt-2 min-h-12 text-muted-foreground">{plan.body}</p>
                  <p className="mt-6 flex items-baseline gap-1">
                    <span className="font-display text-5xl tracking-tight">
                      {money.format(planPrices[id])}
                    </span>
                    <span className="text-muted-foreground">{p.perMonth}</span>
                  </p>
                  <ul className="mt-6 grid flex-1 gap-3">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex gap-3 text-sm leading-relaxed">
                        <Check
                          size={18}
                          aria-hidden
                          className="mt-0.5 shrink-0 text-brand"
                        />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                  <Link
                    to={to("/signup")}
                    onClick={() => track("cta_choose_plan", { plan: id })}
                    className={cn(
                      "mt-8 inline-flex h-12 items-center justify-center rounded-full text-sm font-bold transition-transform hover:scale-[1.03]",
                      isFeatured
                        ? "bg-brand text-white"
                        : "bg-foreground text-background",
                    )}
                  >
                    {plan.cta}
                  </Link>
                </li>
              );
            })}
          </ul>
          <p className="mx-auto mt-6 max-w-6xl text-center text-sm text-muted-foreground">
            {p.currency}
          </p>
        </section>
      </Reveal>

      <Reveal>
        <section aria-labelledby="credits-title" className="px-5 pb-24">
          <div className="mx-auto grid max-w-7xl items-start gap-12 lg:grid-cols-2">
            <div>
              <h2
                id="credits-title"
                className="text-balance font-display text-4xl leading-[1.02] tracking-[-0.02em] sm:text-5xl"
              >
                {p.creditsTitle}
              </h2>
              <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
                {p.creditsBody}
              </p>
            </div>
            <ul className="grid gap-3">
              {p.credits.map((item) => (
                <li key={item} className="glass flex gap-3 rounded-2xl p-5">
                  <span className="bg-brand mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-white">
                    <Check size={12} strokeWidth={3} aria-hidden />
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </Reveal>

      <Reveal>
        <section aria-labelledby="pricing-faq-title" className="px-5 pb-24">
          <div className="mx-auto max-w-3xl">
            <h2
              id="pricing-faq-title"
              className="text-center font-display text-4xl tracking-[-0.02em] sm:text-5xl"
            >
              {p.faqTitle}
            </h2>
            <div className="mt-10 grid gap-3">
              {p.faq.map((item) => (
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
      </Reveal>

      <Reveal>
        <FinalCta />
      </Reveal>
    </>
  );
}
