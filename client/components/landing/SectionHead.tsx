import type { Copy } from "@/locales/en";

export type StatusKey = keyof Copy["landing"]["status"];

export function SectionHead({
  id,
  title,
  body,
}: {
  id: string;
  title: string;
  body?: string;
}) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <h2
        id={id}
        className="text-balance font-display text-4xl leading-[1.02] tracking-[-0.02em] sm:text-5xl"
      >
        {title}
      </h2>
      {body && (
        <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
          {body}
        </p>
      )}
    </div>
  );
}
