import { SectionHead } from "@/components/landing/SectionHead";

export function StepList({
  id,
  title,
  body,
  steps,
}: {
  id: string;
  title: string;
  body?: string;
  steps: { title: string; body: string }[];
}) {
  return (
    <section aria-labelledby={id} className="scroll-mt-24 px-5 py-24">
      <div className="mx-auto max-w-7xl">
        <SectionHead id={id} title={title} body={body} />
        <ol className="mt-14 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, i) => (
            <li key={step.title} className="glass rounded-3xl p-6">
              <span className="bg-brand grid size-10 place-items-center rounded-full font-display text-lg font-bold text-white">
                {i + 1}
              </span>
              <h3 className="mt-5 font-display text-2xl">{step.title}</h3>
              <p className="mt-2 leading-relaxed text-muted-foreground">
                {step.body}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
