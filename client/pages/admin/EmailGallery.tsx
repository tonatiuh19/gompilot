/** Every email Gompilot sends, with sample data. Test sends go only to the signed-in admin's own inbox. */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Monitor, Moon, Send, Smartphone, Sun } from "lucide-react";
import { ErrorNote, PageHeader, Spinner, Toast } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { useResource, useSend } from "@/store/useResource";

/** Force the template's dark rules on (an iframe follows the OS, not a toggle). */
export const forceDark = (html: string) => html.replace("@media (prefers-color-scheme: dark){", "@media all{");

function Seg<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: Array<{ v: NoInfer<T>; label: string; icon?: JSX.Element }>; onChange: (v: NoInfer<T>) => void }) {
  return <div className="gp-seg" role="radiogroup" aria-label={label}>{options.map((o) => <button key={o.v} type="button" role="radio" aria-checked={value === o.v} className={value === o.v ? "is-on" : ""} onClick={() => onChange(o.v)}>{o.icon} {o.label}</button>)}</div>;
}

export default function EmailGallery() {
  const { t } = useTranslation();
  const list = useResource<{ items: Array<{ key: string; subject: string }> }>("/admin/email-previews");
  const [pick, setPick] = useState("");
  const [lang, setLang] = useState<"en" | "es">("en");
  const [width, setWidth] = useState<"desktop" | "phone">("desktop");
  const [mode, setMode] = useState<"light" | "dark">("light");
  const [sent, setSent] = useState("");
  const [failed, setFailed] = useState(false);
  const key = pick || list.data?.items[0]?.key || "";
  const { data: p, loading, error } = useResource<{ subject: string; html: string; text: string }>(key ? `/admin/email-previews/${key}` : null, { lang });
  const { run, busy, error: sendErr } = useSend();
  return (
    <div className="portal-page">
      <PageHeader kicker={t("shell.commandCenter")} title={t("admin.nav.gallery")} subtitle={t("admin.gallery.sub")} actions={<Button disabled={busy || !key} onClick={() => void run<{ ok: boolean; to: string }>("post", `/admin/email-previews/${key}/send`, { lang }).then((r) => { setFailed(r?.ok === false); setSent(r && r.ok !== false ? r.to : ""); })}><Send /> {t("admin.gallery.test")}</Button>} />
      {sent ? <Toast onClose={() => setSent("")}>{t("admin.gallery.sent", { to: sent })}</Toast> : null}
      <ErrorNote error={list.error ?? error ?? sendErr ?? (failed ? "admin.gallery.failed" : null)} />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <select aria-label={t("admin.emails.template")} className="min-h-11 min-w-0 max-w-full rounded-xl border border-input bg-card px-3" value={key} onChange={(e) => setPick(e.target.value)}>{list.data?.items.map((i) => <option key={i.key} value={i.key}>{i.key}</option>)}</select>
        <Seg label={t("profile.language")} value={lang} onChange={setLang} options={[{ v: "en", label: "EN" }, { v: "es", label: "ES" }]} />
        <Seg label={t("admin.gallery.width")} value={width} onChange={setWidth} options={[{ v: "desktop", label: t("admin.gallery.desktop"), icon: <Monitor size={14} /> }, { v: "phone", label: t("admin.gallery.phone"), icon: <Smartphone size={14} /> }]} />
        <Seg label={t("admin.gallery.mode")} value={mode} onChange={setMode} options={[{ v: "light", label: t("admin.gallery.light"), icon: <Sun size={14} /> }, { v: "dark", label: t("admin.gallery.dark"), icon: <Moon size={14} /> }]} />
        {loading ? <Spinner /> : null}
      </div>
      {p ? (
        <>
          <p className="mb-3"><strong>{p.subject}</strong></p>
          <iframe title={p.subject} sandbox="" srcDoc={mode === "dark" ? forceDark(p.html) : p.html} className="mx-auto block h-[720px] w-full rounded-2xl border border-border bg-card" style={{ maxWidth: width === "phone" ? 375 : 720 }} />
        </>
      ) : null}
    </div>
  );
}
