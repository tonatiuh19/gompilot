import type { CSSProperties } from "react";
import { ArrowDown, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { useI18n } from "@/lib/i18n";
import { track } from "@/lib/track";
import { LivingFeed } from "./LivingFeed";

const delay = (ms: number) => ({ "--delay": `${ms}ms` }) as CSSProperties;

export function Hero() {
  const { t, to } = useI18n();
  const h = t.hero;
  const titleWords = h.titleStart.split(" ");
  const ticker = [...h.ticker, ...h.ticker];

  return (
    <section
      aria-labelledby="hero-title"
      className="relative isolate overflow-hidden px-5 pb-0 pt-28 sm:pt-36 lg:min-h-[100svh]"
    >
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -left-40 -top-40 size-[36rem] animate-float rounded-full bg-brand/10" />
        <div
          className="absolute -right-32 top-1/3 size-[30rem] animate-float rounded-full bg-tangerine/10"
          style={{ animationDelay: "-3s" }}
        />
        <div className="absolute inset-0 bg-[linear-gradient(hsl(var(--foreground)/0.045)_1px,transparent_1px),linear-gradient(90deg,hsl(var(--foreground)/0.045)_1px,transparent_1px)] bg-[size:56px_56px]" />
      </div>

      <div className="mx-auto grid max-w-7xl items-center gap-14 lg:grid-cols-[1.05fr_1fr] lg:gap-8">
        <div className="text-center lg:text-left">
          <h1
            id="hero-title"
            className="mt-6 text-balance font-display text-[clamp(2.9rem,11vw,4.5rem)] leading-[0.95] tracking-[-0.025em] lg:text-[clamp(3.5rem,5.6vw,5.5rem)]"
          >
            {titleWords.map((word, i) => (
              <span key={`${word}-${i}`}>
                <span className="inline-block animate-rise" style={delay(120 + i * 90)}>
                  {word}
                </span>{" "}
              </span>
            ))}
            <span
              className="text-brand inline-block animate-rise pb-[0.1em] pr-[0.04em]"
              style={delay(120 + titleWords.length * 90)}
            >
              {h.titleAccent}
            </span>
          </h1>
          <p
            className="mx-auto mt-5 max-w-xl animate-rise text-lg leading-relaxed text-muted-foreground lg:mx-0"
            style={delay(500)}
          >
            {h.subtitle}
          </p>
          <div
            className="mt-8 flex animate-rise flex-col gap-3 sm:flex-row sm:justify-center lg:justify-start"
            style={delay(640)}
          >
            <Link
              to={to("/signup")}
              onClick={() => track("cta_start_free", { place: "hero" })}
              className="bg-brand group inline-flex h-14 items-center justify-center gap-2 rounded-full px-8 text-base font-bold text-white transition-transform duration-300 hover:-translate-y-0.5 hover:scale-[1.03]"
            >
              {h.primary}
              <ArrowRight
                size={18}
                aria-hidden
                className="transition-transform group-hover:translate-x-1"
              />
            </Link>
            <a
              href="#demo"
              onClick={() => track("cta_see_demo")}
              className="glass inline-flex h-14 items-center justify-center gap-2 rounded-full px-8 text-base font-bold transition-all duration-300 hover:-translate-y-0.5 hover:border-foreground/30"
            >
              {h.secondary}
              <ArrowDown size={18} aria-hidden className="animate-bounce" />
            </a>
          </div>

          <ul
            aria-label={h.featuresLabel}
            className="mt-9 flex animate-rise flex-wrap justify-center gap-2 lg:justify-start"
            style={delay(780)}
          >
            {[...h.live, ...h.soon].map((item) => (
              <li
                key={item}
                className="glass rounded-full px-3.5 py-1.5 text-sm font-medium"
              >
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="animate-rise" style={delay(300)}>
          <LivingFeed />
        </div>
      </div>

      <div className="mt-16 border-y border-foreground/10 bg-card/60 py-5 backdrop-blur-sm">
        <p className="sr-only">{h.tickerLabel}: {h.ticker.join(", ")}</p>
        <div
          aria-hidden
          className="overflow-hidden"
        >
          <div className="flex w-max animate-marquee items-center gap-10 whitespace-nowrap font-display text-xl font-bold tracking-tight sm:text-2xl">
            {ticker.map((item, i) => (
              <span key={`${item}-${i}`} className="flex items-center gap-10">
                {item}
                <span className="bg-brand size-2.5 rotate-45 rounded-[2px]" />
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
