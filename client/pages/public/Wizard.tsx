/**
 * The start of everything: seven short steps with a live phone preview. People can fill it in before having
 * an account; the draft survives reloads, and after the email code it's also saved in their account.
 */
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft, ArrowRight, Building2, Check, Plane, Rocket, Store, UserRound, X } from "lucide-react";
import { EMAIL_RE, WIZARD_STEPS, normalizeEmail, type BusinessType, type PublicConfig, type TenantRole, type WizardData, type WizardStep } from "@shared/api";
import { Brand, ErrorNote, Field, Spinner } from "@/components/kit";
import OtpAuthCard from "@/components/OtpAuthCard";
import { PostPreview } from "@/components/social/bits";
import { ColorList } from "@/pages/app/Brands";
import { Button } from "@/components/ui/button";
import { timezones, weekdayName } from "@/lib/time";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchMe } from "@/store/slices/authSlice";
import { clearDraft, fetchDraft, goTo, launchWorkspace, patchWizard, resetWizard, saveDraft } from "@/store/slices/wizardSlice";
import { useResource, useSend } from "@/store/useResource";

const TYPES: Array<{ k: BusinessType; icon: typeof Store }> = [{ k: "creator", icon: UserRound }, { k: "business", icon: Store }, { k: "agency", icon: Building2 }];
const INDUSTRIES = ["food", "beauty", "fitness", "realestate", "retail", "health", "education", "services"] as const;
const VOICES = ["friendly", "expert", "playful", "elegant", "bold"] as const;
export const TAKEOFF_MS = 1700;

/** First thing missing on a step, or null when it can continue. */
export function stepError(step: WizardStep, d: WizardData): string | null {
  if (step === "type" && !d.business_type) return "wizard.err.type";
  if (step === "brand" && d.brand_name.trim().length < 2) return "wizard.err.brand";
  if (step === "schedule" && !d.days.length) return "wizard.err.days";
  return null;
}

export default function Wizard() {
  const { t, i18n } = useTranslation();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { step, data, busy, error } = useAppSelector((s) => s.wizard);
  const { user, bootstrapped } = useAppSelector((s) => s.auth);
  const config = useResource<PublicConfig>("/config");
  const [localErr, setLocalErr] = useState<string | null>(null);
  const [flying, setFlying] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  const lang = i18n.language.startsWith("es") ? "es" : "en";
  const set = (p: Partial<WizardData>) => {
    setLocalErr(null);
    dispatch(patchWizard(p));
  };

  useEffect(() => {
    if (!bootstrapped) void dispatch(fetchMe());
  }, [bootstrapped, dispatch]);
  // Someone who already has a workspace lands in it, unless they asked for another one.
  useEffect(() => {
    if (user?.memberships.length && params.get("new") !== "1" && !flying && step === "type") navigate("/app", { replace: true });
  }, [user, params, flying, step, navigate]);
  const uid = user?.id;
  useEffect(() => {
    if (uid) void dispatch(fetchDraft());
  }, [uid, dispatch]);
  // Signed in (now or before): the account step has nothing to ask.
  useEffect(() => {
    if (user && step === "account") dispatch(goTo("launch"));
    if (bootstrapped && !user && step === "launch") dispatch(goTo("account"));
  }, [user, bootstrapped, step, dispatch]);
  useEffect(() => {
    if (first.current) first.current = false;
    else heading.current?.focus();
    window.scrollTo?.(0, 0);
  }, [step]);

  const i = WIZARD_STEPS.indexOf(step);
  const go = (to: WizardStep) => {
    setLocalErr(null);
    dispatch(goTo(to));
    if (user) void dispatch(saveDraft({ step: to, data }));
  };
  const next = () => {
    const e = stepError(step, data);
    if (e) return setLocalErr(e);
    let n = WIZARD_STEPS[i + 1];
    if (n === "account" && user) n = "launch";
    go(n);
  };
  const back = () => go(step === "launch" ? "team" : WIZARD_STEPS[Math.max(0, i - 1)]);
  const launch = async () => {
    // A resumed draft can be missing something: go to the step that needs it.
    const bad = WIZARD_STEPS.find((s) => stepError(s, data));
    if (bad) {
      dispatch(goTo(bad));
      return setLocalErr(stepError(bad, data));
    }
    const r = await dispatch(launchWorkspace({ ...data, language: data.language ?? lang }));
    if (!launchWorkspace.fulfilled.match(r)) return;
    setFlying(true);
    clearDraft();
    await Promise.all([dispatch(fetchMe()), new Promise((res) => setTimeout(res, TAKEOFF_MS))]);
    dispatch(resetWizard());
    clearDraft();
    navigate("/app", { replace: true, state: { invites_skipped: r.payload.invites_skipped } });
  };

  if (flying)
    return (
      <main className="gp-wiz grid place-items-center overflow-hidden px-4 text-center" role="status">
        <div><Plane size={84} className="gp-takeoff mx-auto text-magenta" aria-hidden /><h1 className="mt-6 font-display text-4xl">{t("wizard.takeoff")}</h1><p className="gp-muted mt-2">{t("wizard.takeoffSub", { brand: data.brand_name })}</p></div>
      </main>
    );
  if (!bootstrapped) return <main className="gp-wiz grid place-items-center"><Spinner label={t("common.loading")} /></main>;
  if (config.data?.signup_mode === "waitlist" && !user) return <WaitlistForm />;

  const slots = [...data.days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => `${weekdayName(d, lang)} ${data.time}`).join(", ");
  const sample = t(`wizard.sample.${(VOICES as readonly string[]).includes(data.voice) ? data.voice : "friendly"}`, { brand: data.brand_name || t("preview.brand") });
  return (
    <main className="gp-wiz px-4 pb-16 pt-5">
      <div className="mx-auto max-w-5xl">
        <header className="mb-6 flex items-center justify-between gap-3">
          <Link to="/" aria-label="Gompilot"><Brand /></Link>
          <span className="flex items-center gap-3">
            <button type="button" className="gp-pill" lang={lang === "es" ? "en" : "es"} onClick={() => void i18n.changeLanguage(lang === "es" ? "en" : "es")}>{lang === "es" ? "English" : "Español"}</button>
            {!user ? <Link className="gp-link-btn" to="/login">{t("auth.signIn")}</Link> : null}
          </span>
        </header>
        <div className="mb-6">
          <div className="gp-wiz-route" role="progressbar" aria-valuemin={1} aria-valuemax={WIZARD_STEPS.length} aria-valuenow={i + 1} aria-label={t("wizard.progress", { n: i + 1, total: WIZARD_STEPS.length })}>
            <span className="gp-wiz-route-done" style={{ width: `${(i / (WIZARD_STEPS.length - 1)) * 100}%` }} />
            <span className="gp-wiz-plane" style={{ left: `calc(15px + (100% - 30px) * ${i / (WIZARD_STEPS.length - 1)})` }}><Plane size={16} aria-hidden /></span>
          </div>
          <p className="gp-muted text-center text-xs font-bold">{t("wizard.progress", { n: i + 1, total: WIZARD_STEPS.length })}</p>
        </div>
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
          <section key={step} className="gp-wiz-step gp-card min-w-0">
            <h1 ref={heading} tabIndex={-1} className="font-display text-3xl outline-none sm:text-4xl">{t(`wizard.${step}.title`)}</h1>
            <p className="gp-muted mb-5 mt-1">{t(`wizard.${step}.sub`)}</p>
            <ErrorNote error={localErr ?? error} />
            {step === "type" ? (
              <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label={t("wizard.type.title")}>
                {TYPES.map(({ k, icon: Icon }) => <button key={k} type="button" role="radio" aria-checked={data.business_type === k} className="gp-choice" onClick={() => set({ business_type: k })}><Icon className="text-brand" aria-hidden /><strong>{t(`wizard.type.${k}`)}</strong><span className="gp-muted text-sm">{t(`wizard.type.${k}Sub`)}</span></button>)}
              </div>
            ) : null}
            {step === "brand" ? (
              <div className="gp-form">
                {data.business_type === "agency" ? <Field label={t("wizard.brand.agency")}><input value={data.workspace_name} maxLength={120} autoComplete="organization" onChange={(e) => set({ workspace_name: e.target.value })} /></Field> : null}
                <Field label={t(data.business_type === "agency" ? "wizard.brand.client" : "wizard.brand.name")}><input value={data.brand_name} maxLength={120} onChange={(e) => set({ brand_name: e.target.value })} /></Field>
                <div className="grid gap-2"><span className="gp-muted text-sm font-semibold">{t("brands.industry")}</span><div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("brands.industry")}>{INDUSTRIES.map((k) => <button key={k} type="button" role="radio" aria-checked={data.industry === k} className="gp-pill" onClick={() => set({ industry: k })}>{t(`industry.${k}`)}</button>)}</div></div>
                <div className="gp-form-grid grid gap-3">
                  <Field label={t("brands.timezone")}><select value={data.timezone} onChange={(e) => set({ timezone: e.target.value })}>{timezones(data.timezone).map((z) => <option key={z}>{z}</option>)}</select></Field>
                  <Field label={t("brands.language")}><select value={data.language ?? lang} onChange={(e) => set({ language: e.target.value as "en" | "es" })}><option value="en">English</option><option value="es">Español</option></select></Field>
                </div>
              </div>
            ) : null}
            {step === "voice" ? (
              <div className="gp-form">
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("wizard.voice.title")}>{VOICES.map((v) => <button key={v} type="button" role="radio" aria-checked={data.voice === v} className="gp-pill" onClick={() => set({ voice: v })}>{t(`wizard.voice.${v}`)}</button>)}</div>
                <Field label={t("brands.audience")}><textarea rows={2} maxLength={500} value={data.audience} placeholder={t("brands.audiencePh")} onChange={(e) => set({ audience: e.target.value })} /></Field>
                <div className="grid gap-2"><span className="gp-muted text-sm font-semibold">{t("wizard.voice.colors")}</span><ColorList colors={data.colors} max={6} onChange={(colors) => set({ colors })} /></div>
              </div>
            ) : null}
            {step === "schedule" ? (
              <div className="gp-form">
                <div className="flex flex-wrap gap-2" role="group" aria-label={t("wizard.schedule.days")}>{[1, 2, 3, 4, 5, 6, 0].map((d) => <button key={d} type="button" className="gp-pill capitalize" aria-pressed={data.days.includes(d)} onClick={() => { const days = data.days.includes(d) ? data.days.filter((x) => x !== d) : [...data.days, d]; set({ days, weekly_goal: Math.max(1, days.length) }); }}>{weekdayName(d, lang)}</button>)}</div>
                <Field label={t("wizard.schedule.time")}><input type="time" value={data.time} onChange={(e) => e.target.value && set({ time: e.target.value })} /></Field>
                <p className="text-sm font-semibold">{t("wizard.schedule.summary", { count: data.days.length })}</p>
                <label className="gp-switch"><input type="checkbox" checked={data.require_approval} onChange={(e) => set({ require_approval: e.target.checked })} /><span>{t("wizard.schedule.approval")}</span></label>
              </div>
            ) : null}
            {step === "team" ? <TeamStep data={data} set={set} /> : null}
            {step === "account" ? <OtpAuthCard askName title={t("wizard.account.card")} subtitle={t("wizard.account.cardSub")} onSignedIn={() => dispatch(goTo("launch"))} /> : null}
            {step === "launch" ? (
              <ul className="grid gap-2">
                {([["brand", data.brand_name], ["voice", data.voice ? t(`wizard.voice.${data.voice}`, { defaultValue: data.voice }) : t("wizard.launch.later")], ["schedule", slots], ["team", data.invites.length ? data.invites.map((x) => x.email).join(", ") : t("wizard.launch.justMe")]] as Array<[WizardStep, string]>).map(([k, v]) => (
                  <li key={k} className="flex items-center gap-3 rounded-xl border border-border p-3"><Check size={18} className="shrink-0 text-success" aria-hidden /><span className="min-w-0 flex-1"><strong className="block text-sm">{t(`wizard.launch.${k}`)}</strong><span className="gp-muted block break-words text-sm">{v}</span></span><button type="button" className="gp-link-btn" aria-label={t("wizard.launch.editN", { what: t(`wizard.launch.${k}`) })} onClick={() => go(k)}>{t("wizard.launch.edit")}</button></li>
                ))}
              </ul>
            ) : null}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
              {i > 0 ? <Button type="button" variant="outline" disabled={busy} onClick={back}><ArrowLeft /> {t("common.back")}</Button> : <span />}
              {step === "launch" ? (
                <Button type="button" className="gp-btn-primary" disabled={busy} onClick={() => void launch()}><Rocket /> {busy ? t("wizard.launching") : t("wizard.launchBtn")}</Button>
              ) : step !== "account" ? (
                <Button type="button" className="gp-btn-primary" onClick={next}>{t(step === "team" && !data.invites.length ? "wizard.skip" : "common.continue")} <ArrowRight /></Button>
              ) : null}
            </div>
          </section>
          <aside className="hidden lg:block" aria-hidden>
            <PostPreview name={data.brand_name} color={data.colors[0]} caption={sample} media={[]} type="post" placeholder={<div className="grid h-full place-items-center p-5 text-center font-display text-2xl leading-tight text-white" style={{ background: `linear-gradient(150deg, ${data.colors[0] ?? "hsl(var(--brand))"}, ${data.colors[1] ?? "hsl(var(--magenta))"})` }}>{t(`wizard.visual.${data.industry || "services"}`)}</div>} />
            <p className="gp-muted mt-3 text-center text-xs">{slots || t("wizard.previewNote")}</p>
          </aside>
        </div>
      </div>
    </main>
  );
}

function TeamStep({ data, set }: { data: WizardData; set: (p: Partial<WizardData>) => void }) {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<TenantRole>("editor");
  const [err, setErr] = useState<string | null>(null);
  const add = () => {
    const e = normalizeEmail(email);
    if (!EMAIL_RE.test(e)) return setErr("validation.email");
    setErr(null);
    set({ invites: [...data.invites.filter((x) => x.email !== e), { email: e, role }].slice(0, 10) });
    setEmail("");
  };
  return (
    <div className="gp-form">
      <form className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_160px_auto]" noValidate onSubmit={(e) => { e.preventDefault(); add(); }}>
        <Field label={t("team.email")}><input type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Field label={t("team.role")}><select value={role} onChange={(e) => setRole(e.target.value as TenantRole)}>{(["admin", "editor", "viewer", "client"] as const).map((r) => <option key={r} value={r}>{t(`role.${r}`)}</option>)}</select></Field>
        <Button type="submit" variant="outline" className="min-h-11">{t("common.add")}</Button>
      </form>
      <p className="gp-muted text-xs">{t(`roleSub.${role}`)}</p>
      <ErrorNote error={err} />
      <ul className="grid gap-2">{data.invites.map((x) => <li key={x.email} className="flex items-center gap-3 rounded-xl border border-border p-2 pl-3"><span className="min-w-0 flex-1 break-all">{x.email}</span><span className="gp-muted text-sm">{t(`role.${x.role}`)}</span><button type="button" className="pf-icon-btn" aria-label={t("common.removeN", { name: x.email })} onClick={() => set({ invites: data.invites.filter((y) => y.email !== x.email) })}><X size={16} /></button></li>)}</ul>
    </div>
  );
}

/** Sign-ups closed: same page, but it saves a place in line. Approved people sign in normally. */
function WaitlistForm() {
  const { t, i18n } = useTranslation();
  const [f, setF] = useState({ email: "", name: "", business_type: "business", website: "" });
  const [done, setDone] = useState(false);
  const shown = useRef(Date.now());
  const { run, busy, error, setError } = useSend();
  return (
    <main className="gp-wiz grid place-items-center px-4 py-10">
      <div className="w-full max-w-md">
        <Link to="/" className="mb-6 flex justify-center" aria-label="Gompilot"><Brand /></Link>
        <section className="gp-card">
          {done ? (
            <div role="status" className="text-center"><Check size={40} className="mx-auto text-success" aria-hidden /><h1 className="mt-2 font-display text-3xl">{t("waitlist.done")}</h1><p className="gp-muted mt-2">{t("waitlist.doneSub")}</p></div>
          ) : (
            <form className="gp-form" noValidate onSubmit={async (e) => {
              e.preventDefault();
              if (!EMAIL_RE.test(normalizeEmail(f.email))) return setError("validation.email");
              if (await run("post", "/waitlist", { ...f, email: normalizeEmail(f.email), name: f.name.trim() || undefined, elapsed: Date.now() - shown.current, locale: i18n.language.startsWith("es") ? "es" : "en" })) setDone(true);
            }}>
              <div><h1 className="font-display text-3xl">{t("waitlist.title")}</h1><p className="gp-muted mt-1">{t("waitlist.sub")}</p></div>
              <Field label={t("auth.email")}><input type="email" autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
              <Field label={t("auth.yourName")}><input autoComplete="name" value={f.name} maxLength={120} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
              <Field label={t("admin.waitlist.type")}><select value={f.business_type} onChange={(e) => setF({ ...f, business_type: e.target.value })}>{TYPES.map(({ k }) => <option key={k} value={k}>{t(`wizard.type.${k}`)}</option>)}</select></Field>
              <label className="gp-hp" aria-hidden>Website<input tabIndex={-1} autoComplete="off" value={f.website} onChange={(e) => setF({ ...f, website: e.target.value })} /></label>
              <ErrorNote error={error} />
              <Button type="submit" className="gp-btn-primary" disabled={busy}>{t("waitlist.join")}</Button>
            </form>
          )}
        </section>
        <p className="mt-5 text-center text-sm">{t("waitlist.have")} <Link className="gp-link-btn" to="/login">{t("auth.signIn")}</Link></p>
      </div>
    </main>
  );
}
