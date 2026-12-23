import { Link } from "react-router-dom";
import type { Copy } from "@/locales/en";
import { useI18n } from "@/lib/i18n";

export default function Placeholder({
  page,
}: {
  page: keyof Copy["placeholder"]["pages"];
}) {
  const { t, to } = useI18n();
  const p = t.placeholder;

  return (
    <section className="grid min-h-[75svh] place-items-center px-5 pb-16 pt-32 text-center">
      <div>
        <h1 className="text-brand pb-2 font-display text-5xl sm:text-7xl">
          {p.pages[page]}
        </h1>
        <p className="mt-4 text-xl font-bold">{p.title}</p>
        <p className="mt-2 text-muted-foreground">{p.body}</p>
        <Link
          to={to("/")}
          className="glass mt-8 inline-flex rounded-full px-6 py-3 font-bold"
        >
          {p.back}
        </Link>
      </div>
    </section>
  );
}
