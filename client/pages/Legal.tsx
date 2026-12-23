import { LEGAL_UPDATED, legal, type LegalPage } from "@/content/legal";
import { useI18n } from "@/lib/i18n";

export default function Legal({ page }: { page: LegalPage }) {
  const { locale } = useI18n();
  const doc = legal[locale as "en" | "es"][page];
  const date = new Date(`${LEGAL_UPDATED}T12:00:00Z`).toLocaleDateString(locale === "es" ? "es-MX" : "en-US", { dateStyle: "long", timeZone: "UTC" });
  return (
    <article className="mx-auto max-w-3xl px-5 pb-20 pt-36">
      <h1 className="font-display text-5xl text-brand sm:text-6xl">{doc.title}</h1>
      <p className="mt-3 text-sm text-muted-foreground">{locale === "es" ? "Actualizado el" : "Updated"} {date}</p>
      <p className="mt-6 text-lg">{doc.intro}</p>
      {doc.sections.map((s) => (
        <section key={s.h} className="mt-10">
          <h2 className="text-2xl font-bold">{s.h}</h2>
          {s.p.map((p) => <p key={p} className="mt-3 leading-relaxed text-muted-foreground">{p}</p>)}
        </section>
      ))}
    </article>
  );
}
