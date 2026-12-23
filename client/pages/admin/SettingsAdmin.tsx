import { useState } from "react";
import { useTranslation } from "react-i18next";
import { platformCan } from "@shared/api";
import { Card, ErrorNote, Field, PageHeader, Spinner, Toast } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { useAppSelector } from "@/store/hooks";
import { useResource, useSend } from "@/store/useResource";

type Row = { setting_key: string; setting_value: string };
export default function SettingsAdmin() {
  const { t } = useTranslation();
  const canWrite = platformCan(useAppSelector((s) => s.auth.user?.platform_role), "settings.write");
  const { data, loading, error, reload } = useResource<{ items: Row[] }>("/admin/settings");
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [ok, setOk] = useState(false);
  const { run, busy, error: sendErr } = useSend();
  const val = (k: string) => edits[k] ?? data?.items.find((r) => r.setting_key === k)?.setting_value ?? "";
  const save = async (body: Record<string, string>) => {
    if (!Object.keys(body).length || !(await run("put", "/admin/settings", body))) return;
    setOk(true);
    await reload();
    // Only what was saved: the switch above must not drop numbers still being typed.
    setEdits((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !(k in body))));
  };
  const waitlist = val("signup_mode") === "waitlist";
  return (
    <div className="portal-page">
      <PageHeader kicker={t("shell.commandCenter")} title={t("admin.nav.settings")} subtitle={t("admin.settings.sub")} />
      {ok ? <Toast onClose={() => setOk(false)}>{t("common.saved")}</Toast> : null}
      <ErrorNote error={error ?? sendErr} />
      {loading && !data ? <Spinner label={t("common.loading")} /> : null}
      {data ? (
        <div className="grid gap-4">
          <Card title={t("admin.settings.signups")}>
            <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label={t("admin.settings.signups")}>
              {(["open", "waitlist"] as const).map((m) => <button key={m} type="button" role="radio" aria-checked={waitlist === (m === "waitlist")} disabled={!canWrite || busy} className="gp-choice" onClick={() => void save({ signup_mode: m })}><strong>{t(`admin.settings.${m}`)}</strong><span className="gp-muted text-sm">{t(`admin.settings.${m}Sub`)}</span></button>)}
            </div>
          </Card>
          <Card title={t("admin.settings.security")}>
            <fieldset disabled={!canWrite || busy} className="gp-form max-w-md">
              {(["session_days", "otp_hourly_limit", "grace_days"] as const).map((k) => <Field key={k} label={t(`admin.settings.${k}`)} hint={t(`admin.settings.${k}Sub`)}><input type="number" value={val(k)} onChange={(e) => setEdits({ ...edits, [k]: e.target.value })} /></Field>)}
              {canWrite ? <Button type="button" className="justify-self-start" disabled={busy || !Object.keys(edits).length} onClick={() => void save(edits)}>{t("common.save")}</Button> : null}
            </fieldset>
          </Card>
          <p className="gp-muted text-sm">{t("admin.settings.version", { v: val("app_version").replace(/^0$/, "") || "–" })}</p>
        </div>
      ) : null}
    </div>
  );
}
