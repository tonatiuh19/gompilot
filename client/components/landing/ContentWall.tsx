import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { SectionHead } from "./SectionHead";

const images = [
  "/showcase/taqueria.svg",
  "/showcase/gym.svg",
  "/showcase/skincare.svg",
  "/showcase/real-estate.svg",
];

export function ContentWall() {
  const { t } = useI18n();
  const w = t.landing.wall;

  return (
    <section aria-labelledby="wall-title" className="px-5 py-24">
      <div className="mx-auto max-w-7xl">
        <SectionHead id="wall-title" title={w.title} body={w.body} />
        <ul className="mt-14 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {w.items.map((item, i) => (
            <li
              key={item.name}
              className={cn(
                "relative overflow-hidden rounded-3xl border bg-card shadow-[0_24px_50px_-30px_hsl(236_45%_12%/0.4)]",
                i % 2 === 1 && "lg:translate-y-10",
              )}
            >
              <img
                src={images[i]}
                alt={item.alt}
                width={400}
                height={500}
                loading="lazy"
                className="aspect-[4/5] w-full object-cover"
              />
              <div className="glass absolute inset-x-3 bottom-3 rounded-2xl p-3">
                <p className="text-[11px] font-bold text-brand">{item.kind}</p>
                <p className="text-sm font-bold">{item.name}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
