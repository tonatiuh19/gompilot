import {
  useEffect,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
} from "react";
import {
  Bookmark,
  CalendarClock,
  Check,
  Heart,
  MessageCircle,
  Send,
  Sparkles,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function Phone({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "aspect-[9/18.5] rounded-[2.6rem] border border-foreground/20 bg-[hsl(234_30%_4%)] p-2 shadow-[0_40px_80px_-30px_hsl(236_45%_12%/0.45)]",
        className,
      )}
    >
      <div className="relative flex h-full flex-col overflow-hidden rounded-[2.1rem] bg-card">
        <div className="absolute left-1/2 top-2 z-10 h-5 w-20 -translate-x-1/2 rounded-full bg-black" />
        {children}
      </div>
    </div>
  );
}

function Layer({
  position,
  depth,
  delay = 0,
  children,
}: {
  position: string;
  depth: number;
  delay?: number;
  children: ReactNode;
}) {
  return (
    <div className={cn("absolute", position)}>
      <div
        className="transition-[translate] duration-700 ease-out"
        style={{
          translate: `calc(var(--px, 0) * ${depth}px) calc(var(--py, 0) * ${depth * 0.6}px)`,
        }}
      >
        <div
          className="animate-float"
          style={{ animationDelay: `${delay}ms` }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

function FullBleed({
  src,
  alt,
  name,
  caption,
  kind,
}: {
  src: string;
  alt: string;
  name: string;
  caption: string;
  kind: string;
}) {
  return (
    <>
      <img
        src={src}
        alt={alt}
        width={400}
        height={800}
        className="absolute inset-0 size-full object-cover"
      />
      <div className="absolute inset-x-0 bottom-0 bg-black/75 p-4 text-white">
        <span className="rounded-full border border-white/30 bg-black/40 px-2 py-0.5 text-[10px] font-bold">
          {kind}
        </span>
        <p className="mt-2 text-xs font-bold">{name}</p>
        <p className="text-xs text-white/85">{caption}</p>
      </div>
    </>
  );
}

function TypedPrompt({ prompts }: { prompts: string[] }) {
  const [index, setIndex] = useState(0);
  const [count, setCount] = useState(0);

  useEffect(() => {
    // Decided here, not in the first render: that one has to match the built HTML.
    if (prefersReducedMotion()) return setCount(Infinity);
    const full = prompts[index];
    const timer =
      count < full.length
        ? setTimeout(() => setCount(count + 1), 42)
        : setTimeout(() => {
            setCount(0);
            setIndex((index + 1) % prompts.length);
          }, 2600);
    return () => clearTimeout(timer);
  }, [count, index, prompts]);

  const current = prompts[index];
  return (
    <>
      <span className="sr-only">{prompts[0]}</span>
      <span aria-hidden>
        {current.slice(0, count)}
        <span className="ml-0.5 inline-block h-3 w-px translate-y-0.5 animate-blink bg-foreground" />
      </span>
    </>
  );
}

export function LivingFeed() {
  const { t } = useI18n();
  const f = t.feed;
  const stageRef = useRef<HTMLDivElement>(null);

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const el = stageRef.current;
    if (!el || e.pointerType !== "mouse" || prefersReducedMotion()) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--px", ((e.clientX - r.left) / r.width * 2 - 1).toFixed(3));
    el.style.setProperty("--py", ((e.clientY - r.top) / r.height * 2 - 1).toFixed(3));
  }

  function onPointerLeave() {
    stageRef.current?.style.setProperty("--px", "0");
    stageRef.current?.style.setProperty("--py", "0");
  }

  return (
    <figure className="relative">
      <div
        ref={stageRef}
        role="group"
        aria-label={f.label}
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
        className="relative mx-auto h-[600px] w-full max-w-[600px] [perspective:1600px]"
      >
        <div aria-hidden className="absolute inset-0 grid place-items-center">
          {[340, 520, 700].map((size, i) => (
            <div
              key={size}
              className="absolute rounded-full border border-foreground/[0.08]"
              style={{
                width: size,
                height: size,
                borderStyle: i === 1 ? "dashed" : "solid",
              }}
            />
          ))}
        </div>

        <Layer position="left-0 top-20 hidden w-[215px] sm:block" depth={-14} delay={-1500}>
          <div className="[transform:rotateY(24deg)_rotateZ(-7deg)]">
            <Phone className="opacity-95">
              <FullBleed
                src="/showcase/gym.svg"
                alt={f.gym.alt}
                name={f.gym.name}
                caption={f.gym.caption}
                kind={f.reel}
              />
            </Phone>
          </div>
        </Layer>

        <Layer position="right-0 top-14 hidden w-[215px] sm:block" depth={-14} delay={-3200}>
          <div className="[transform:rotateY(-24deg)_rotateZ(7deg)]">
            <Phone className="opacity-95">
              <FullBleed
                src="/showcase/skincare.svg"
                alt={f.skincare.alt}
                name={f.skincare.name}
                caption={f.skincare.caption}
                kind={f.story}
              />
            </Phone>
          </div>
        </Layer>

        <Layer position="left-1/2 top-2 w-[272px] -translate-x-1/2" depth={22}>
          <div className="[transform:rotateY(-7deg)_rotateX(3deg)]">
            <Phone>
              <div className="flex items-center gap-2 px-4 pb-2 pt-10">
                <span className="bg-brand size-8 rounded-full p-0.5">
                  <span className="grid size-full place-items-center rounded-full bg-card text-[11px] font-bold">
                    TL
                  </span>
                </span>
                <span className="text-xs font-bold">{f.taqueria.name}</span>
                <span className="ml-auto text-[10px] text-muted-foreground">
                  {f.post}
                </span>
              </div>
              <img
                src="/showcase/taqueria.svg"
                alt={f.taqueria.alt}
                width={400}
                height={500}
                {...{ fetchpriority: "high" }}
                className="aspect-[4/5] w-full object-cover"
              />
              <div className="flex items-center gap-3 px-4 pt-3" aria-hidden>
                <Heart size={18} className="fill-magenta text-magenta" />
                <MessageCircle size={18} />
                <Send size={18} />
                <Bookmark size={18} className="ml-auto" />
              </div>
              <p className="px-4 pt-2 text-xs leading-relaxed">
                <span className="font-bold">{f.taqueria.name}</span>{" "}
                {f.taqueria.caption}
              </p>
            </Phone>
          </div>
        </Layer>

        <Layer position="left-0 top-8 z-10 sm:left-4 sm:top-4" depth={-30} delay={-800}>
          <div className="glass max-w-[200px] rounded-2xl p-3">
            <p className="flex items-center gap-1.5 text-[11px] font-bold text-brand">
              <Sparkles size={12} aria-hidden /> {f.promptLabel}
            </p>
            <p className="mt-1 min-h-[2.6rem] text-xs leading-snug">
              <TypedPrompt prompts={f.prompts} />
            </p>
          </div>
        </Layer>

        <div
          className="absolute right-0 top-[300px] z-10 sm:right-6 animate-pop"
          style={{ animationDelay: "900ms" }}
        >
          <div className="glass flex items-center gap-2 rounded-full py-2 pl-2 pr-4 text-xs font-bold">
            <span className="bg-brand grid size-7 place-items-center rounded-full text-white">
              <CalendarClock size={14} aria-hidden />
            </span>
            {f.scheduled}
          </div>
        </div>

        <div
          className="absolute bottom-24 left-0 z-10 hidden sm:block animate-pop"
          style={{ animationDelay: "1300ms" }}
        >
          <div className="glass flex items-center gap-3 rounded-2xl p-2 pr-4">
            <img
              src="/showcase/real-estate.svg"
              alt={f.realEstate.alt}
              width={48}
              height={48}
              className="size-12 rounded-xl object-cover"
            />
            <div className="text-xs">
              <p className="font-bold">{f.realEstate.name}</p>
              <p className="text-muted-foreground">{f.listing}</p>
              <p className="mt-0.5 flex items-center gap-1 text-success">
                <Check size={12} aria-hidden /> {f.approved}
              </p>
            </div>
          </div>
        </div>

        <div
          className="absolute bottom-6 right-2 z-10 animate-pop sm:right-24"
          style={{ animationDelay: "1700ms" }}
        >
          <div className="flex items-center gap-2 rounded-full border border-success/40 bg-card py-2 pl-2 pr-4 text-sm font-bold">
            <span className="grid size-6 place-items-center rounded-full bg-success text-white animate-ring">
              <Check size={14} strokeWidth={3} aria-hidden />
            </span>
            {f.published}
          </div>
        </div>
      </div>
      <figcaption className="mt-3 text-center text-xs text-muted-foreground">
        {f.disclaimer}
      </figcaption>
    </figure>
  );
}
