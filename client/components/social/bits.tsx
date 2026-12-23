/** Small social building blocks shared by the workspace, the review link and the Command Center. */
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Bookmark, CircleUserRound, Heart, Image as ImageIcon, Images, MessageCircle, Play, Send, Smartphone, SquareStack } from "lucide-react";
import type { BrandRow, PostMedia, PostRow, PostType, SocialNetwork } from "@shared/api";
import { cn } from "@/lib/utils";
import { FilterSelect } from "@/components/kit";

/** Brand glyphs drawn here: lucide no longer ships them. */
export function NetworkIcon({ network, size = 16 }: { network: SocialNetwork; size?: number }) {
  return network === "facebook" ? (
    <svg width={size} height={size} viewBox="0 0 24 24" role="img" aria-label="Facebook" className="shrink-0 text-brand">
      <path fill="currentColor" d="M22 12a10 10 0 1 0-11.6 9.9v-7H7.9V12h2.5V9.8c0-2.5 1.5-3.9 3.8-3.9 1.1 0 2.2.2 2.2.2v2.5h-1.2c-1.3 0-1.6.8-1.6 1.6V12h2.8l-.5 2.9h-2.3v7A10 10 0 0 0 22 12Z" />
    </svg>
  ) : (
    <svg width={size} height={size} viewBox="0 0 24 24" role="img" aria-label="Instagram" className="shrink-0 text-magenta" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="3" width="18" height="18" rx="5.5" />
      <circle cx="12" cy="12" r="4.2" />
      <circle cx="17.3" cy="6.7" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  );
}

const TYPE_ICON = { post: ImageIcon, carousel: Images, reel: Play, story: Smartphone } as const;
export function TypeIcon({ type, size = 14 }: { type: PostType; size?: number }) {
  const Icon = TYPE_ICON[type] ?? SquareStack;
  return <Icon size={size} aria-hidden className="shrink-0" />;
}

export function MediaThumb({ media, className }: { media?: PostMedia; className?: string }) {
  return (
    <span className={cn("grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-muted text-muted-foreground", className)}>
      {!media ? <ImageIcon size={18} aria-hidden /> : media.kind === "video" ? <video src={media.url} muted preload="metadata" className="size-full object-cover" /> : <img src={media.url} alt="" loading="lazy" className="size-full object-cover" />}
    </span>
  );
}

export function PostNetworks({ post }: { post: Pick<PostRow, "targets"> }) {
  return (
    <span className="inline-flex items-center gap-1">
      {[...new Set(post.targets.map((t) => t.network))].map((n) => (
        <NetworkIcon key={n} network={n} />
      ))}
    </span>
  );
}

/** What the post will look like on a phone. `placeholder` fills the media area when there is nothing yet. */
export function PostPreview({ name, caption, media, type, color, placeholder, logo }: { name: string; caption: string; media: PostMedia[]; type: PostType; color?: string; placeholder?: ReactNode; logo?: string | null }) {
  const { t } = useTranslation();
  const [i, setI] = useState(0);
  const m = media[Math.min(i, media.length - 1)];
  const tall = type === "reel" || type === "story";
  const handle = (name || t("preview.brand")).toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "") || "brand";
  return (
    <figure className="gp-phone" aria-label={t("preview.label")}>
      <figcaption className="flex items-center gap-2 px-3 py-2 text-sm font-bold">
        {logo ? <img src={logo} alt="" className="size-7 rounded-full object-cover" /> : <span className="grid size-7 place-items-center rounded-full text-xs text-white" style={{ background: color ?? "hsl(var(--brand))" }} aria-hidden>{(name || "G").slice(0, 1).toUpperCase()}</span>}
        <span className="truncate">{handle}</span>
      </figcaption>
      <div className="gp-phone-media" style={{ aspectRatio: tall ? "9 / 16" : "4 / 5" }}>
        {m ? m.kind === "video" ? <video key={m.url} src={m.url} muted controls playsInline preload="metadata" /> : <img src={m.url} alt="" /> : placeholder ?? <div className="grid h-full place-items-center text-muted-foreground"><ImageIcon size={34} aria-hidden /></div>}
        {media.length > 1 ? (
          <div className="absolute inset-x-0 bottom-2 flex justify-center gap-1">
            {media.map((x, n) => (
              <button key={x.url + n} type="button" onClick={() => setI(n)} aria-label={t("preview.slide", { n: n + 1 })} className="grid size-6 place-items-center">
                <span className={cn("size-2 rounded-full bg-white", n !== i && "opacity-50")} />
              </button>
            ))}
          </div>
        ) : null}
      </div>
      <div className="px-3 py-2">
        <div className="flex gap-3" aria-hidden>
          <Heart size={18} /> <MessageCircle size={18} /> <Send size={18} /> <Bookmark size={18} className="ml-auto" />
        </div>
        {type === "story" ? null : (
          <p className="mt-2 max-h-28 overflow-y-auto whitespace-pre-wrap break-words text-xs leading-relaxed">
            <strong>{handle}</strong> {caption || <span className="text-muted-foreground">{t("preview.caption")}</span>}
          </p>
        )}
      </div>
    </figure>
  );
}

export function BrandFilter({ brands, value, onChange }: { brands: BrandRow[]; value: string; onChange: (v: string) => void }) {
  const { t } = useTranslation();
  if (brands.length < 2) return null;
  return <FilterSelect label={t("common.brand")} value={value} options={brands.map((b) => ({ value: String(b.id), label: b.name }))} onChange={onChange} />;
}

export function AccountName({ network, name }: { network: SocialNetwork; name: string }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <NetworkIcon network={network} />
      <span className="truncate">{name}</span>
    </span>
  );
}
export const Avatar = ({ src }: { src: string | null }) => (src ? <img src={src} alt="" className="size-10 shrink-0 rounded-full object-cover" /> : <CircleUserRound size={36} className="shrink-0 text-muted-foreground" aria-hidden />);
