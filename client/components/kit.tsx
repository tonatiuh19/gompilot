/** Small shared UI kit (groundwork kit.tsx subset, Gompilot-branded). */
import { useEffect, useState, type ReactNode } from "react";
import { Inbox, Loader2, Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import { translateApiError } from "@/lib/api";
import { cn } from "@/lib/utils";

export function Brand({ compact = false, inverted = false }: { compact?: boolean; inverted?: boolean }) {
  return (
    <span className={cn("gp-brand", inverted && "gp-brand--inverted", compact && "gp-brand--compact")}>
      <img src="/logo-mark.svg" alt="" />
      <span>Gompilot</span>
    </span>
  );
}

export function PageHeader({ title, subtitle, actions, kicker }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; kicker?: ReactNode }) {
  return (
    <header className="gp-page-header">
      <div className="min-w-0">
        {kicker ? <p className="gp-kicker">{kicker}</p> : null}
        <h1>{title}</h1>
        {subtitle ? <p className="gp-page-sub">{subtitle}</p> : null}
      </div>
      {actions ? <div className="gp-page-actions">{actions}</div> : null}
    </header>
  );
}

export function StatCard({ label, value, hint, tone = "default", icon }: { label: string; value: ReactNode; hint?: ReactNode; tone?: "default" | "red" | "green" | "gold"; icon?: ReactNode }) {
  return (
    <div className={`gp-stat gp-stat--${tone}`}>
      <div className="gp-stat-top">
        <span className="gp-stat-label">{label}</span>
        {icon ? <span className="gp-stat-icon">{icon}</span> : null}
      </div>
      <strong className="gp-stat-value">{value}</strong>
      {hint ? <span className="gp-stat-hint">{hint}</span> : null}
    </div>
  );
}

const STATUS_TONE: Record<string, string> = {
  active: "green", published: "green", sent: "green", succeeded: "green", approved: "green", replied: "green",
  scheduled: "blue", publishing: "blue", processing: "blue", running: "blue", queued: "blue", trialing: "blue", pro: "blue", admin: "blue", editor: "blue", open: "blue", ready: "blue",
  pending_approval: "gold", pending: "gold", waiting: "gold", canceling: "gold", incomplete: "gold", client: "gold", changes_requested: "gold",
  failed: "red", partially_failed: "red", reconnect_required: "red", suspended: "red", past_due: "red", rejected: "red", expired: "red",
  owner: "purple", enterprise: "purple", agency: "purple",
};
export function StatusBadge({ value, labelKey }: { value: string | null | undefined; labelKey?: string }) {
  const { t } = useTranslation();
  if (!value) return <span className="gp-muted">–</span>;
  return <span className={`gp-badge gp-badge--${STATUS_TONE[value] ?? "gray"}`}>{t(labelKey ?? `status.${value}`, { defaultValue: value })}</span>;
}

export function ErrorNote({ error, onRetry, opts }: { error: string | null | undefined; onRetry?: () => void; opts?: Record<string, unknown> }) {
  const { t } = useTranslation();
  if (!error) return null;
  return (
    <div className="gp-error" role="alert">
      <span>{translateApiError(t, error, opts)}</span>
      {onRetry ? (
        <button type="button" className="gp-link-btn" onClick={onRetry}>
          {t("common.retry")}
        </button>
      ) : null}
    </div>
  );
}

export function EmptyState({ icon, title, body, action }: { icon?: ReactNode; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="gp-empty">
      <div className="gp-empty-icon">{icon ?? <Inbox size={26} />}</div>
      <h3>{title}</h3>
      {body ? <p>{body}</p> : null}
      {action}
    </div>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <span className="gp-inline-spinner" role="status">
      <Loader2 className="spin" size={16} aria-hidden />
      {label ? <span>{label}</span> : null}
    </span>
  );
}

export function Card({ children, className, title, actions }: { children: ReactNode; className?: string; title?: ReactNode; actions?: ReactNode }) {
  return (
    <section className={cn("gp-card", className)}>
      {title || actions ? (
        <div className="gp-card-head">
          {title ? <h2>{title}</h2> : <span />}
          {actions}
        </div>
      ) : null}
      {children}
    </section>
  );
}

/** Debounced search box (300ms) for server-side grids. */
export function SearchBox({ value, onSearch, placeholder }: { value: string; onSearch: (q: string) => void; placeholder?: string }) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  useEffect(() => {
    if (draft === value) return;
    const id = setTimeout(() => onSearch(draft), 300);
    return () => clearTimeout(id);
  }, [draft]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <label className="gp-search">
      <Search size={16} aria-hidden />
      <input type="search" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={placeholder ?? t("grid.search")} aria-label={placeholder ?? t("grid.search")} />
    </label>
  );
}

export function FilterSelect({ label, value, options, onChange }: { label: string; value: string; options: Array<{ value: string; label: string }>; onChange: (v: string) => void }) {
  const { t } = useTranslation();
  return (
    <label className="gp-filter">
      <span className="sr-only">{label}</span>
      <select value={value || "all"} onChange={(e) => onChange(e.target.value)} aria-label={label}>
        <option value="all">{t("grid.allOf", { label })}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}


/** Two or more mutually exclusive views on one page. */
export function Tabs<T extends string>({ value, options, onChange, label }: { value: T; options: Array<{ value: NoInfer<T>; label: string }>; onChange: (v: NoInfer<T>) => void; label: string }) {
  return (
    <div className="gp-tabs" role="tablist" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" role="tab" aria-selected={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Field({ label, hint, children, className }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn("gp-field", className)}>
      <span>{label}</span>
      {children}
      {hint ? <small className="gp-muted text-xs">{hint}</small> : null}
    </label>
  );
}

export function Toast({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="gp-toast mb-4" role="status">
      <span>{children}</span>
      <button type="button" className="gp-link-btn" onClick={onClose}>
        {t("common.dismiss")}
      </button>
    </div>
  );
}

/** Used/limit bar. max 0 = unlimited. */
export function UsageBar({ label, used, max }: { label: string; used: number; max: number }) {
  const { t } = useTranslation();
  const pct = max > 0 ? Math.min(100, Math.round((used / max) * 100)) : 0;
  return (
    <div className="grid gap-1">
      <div className="flex justify-between gap-2 text-sm">
        <span>{label}</span>
        <strong>{max > 0 ? `${used} / ${max}` : `${used} · ${t("common.unlimited")}`}</strong>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={label} aria-valuenow={used} aria-valuemin={0} aria-valuemax={max || undefined}>
        <div className={cn("h-full rounded-full", pct >= 100 ? "bg-destructive" : pct >= 80 ? "bg-tangerine" : "bg-brand")} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
export { formatDate } from "@/lib/time";
