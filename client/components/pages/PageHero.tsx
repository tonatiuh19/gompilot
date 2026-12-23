import type { CSSProperties, ReactNode } from "react";

export const primaryCta =
  "bg-brand inline-flex h-14 items-center justify-center gap-2 rounded-full px-8 text-base font-bold text-white transition-transform duration-300 hover:-translate-y-0.5 hover:scale-[1.03]";

export const secondaryCta =
  "glass inline-flex h-14 items-center justify-center gap-2 rounded-full px-8 text-base font-bold transition-transform duration-300 hover:-translate-y-0.5";

export function PageHero({
  eyebrow,
  title,
  body,
  children,
}: {
  eyebrow: string;
  title: string;
  body: string;
  children?: ReactNode;
}) {
  const delay = (ms: number) => ({ "--delay": `${ms}ms` }) as CSSProperties;

  return (
    <section
      aria-labelledby="page-title"
      className="px-5 pb-20 pt-32 sm:pt-40"
    >
      <div className="mx-auto max-w-4xl text-center">
        <p
          className="glass animate-rise inline-flex rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-[0.14em]"
          style={delay(0)}
        >
          {eyebrow}
        </p>
        <h1
          id="page-title"
          className="mt-6 animate-rise text-balance font-display text-5xl leading-[0.98] tracking-[-0.025em] sm:text-7xl"
          style={delay(120)}
        >
          {title}
        </h1>
        <p
          className="mx-auto mt-6 max-w-2xl animate-rise text-lg leading-relaxed text-muted-foreground"
          style={delay(240)}
        >
          {body}
        </p>
        {children && (
          <div
            className="mt-9 flex animate-rise flex-col justify-center gap-3 sm:flex-row"
            style={delay(360)}
          >
            {children}
          </div>
        )}
      </div>
    </section>
  );
}
