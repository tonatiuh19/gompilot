import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Card, ErrorNote, Field, PageHeader, Toast } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { useAppDispatch } from "@/store/hooks";
import { fetchMe } from "@/store/slices/authSlice";
import { useMembership, useSend } from "@/store/useResource";

export default function Settings() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const m = useMembership();
  const [name, setName] = useState(m?.tenant_name ?? "");
  const [ok, setOk] = useState(false);
  const { run, busy, error } = useSend();
  return (
    <div className="portal-page">
      <PageHeader title={t("nav.settings")} subtitle={t("settings.sub")} />
      {ok ? <Toast onClose={() => setOk(false)}>{t("common.saved")}</Toast> : null}
      <Card title={t("settings.workspace")}>
        <form className="gp-form max-w-md" onSubmit={async (e) => { e.preventDefault(); if (await run("patch", "/app/tenant", { name: name.trim() })) { setOk(true); void dispatch(fetchMe()); } }}>
          <Field label={t("settings.name")}><input value={name} maxLength={120} onChange={(e) => setName(e.target.value)} /></Field>
          <ErrorNote error={error} />
          <Button type="submit" className="justify-self-start" disabled={busy || name.trim().length < 2}>{t("common.save")}</Button>
        </form>
      </Card>
      <Card title={t("settings.another")} className="mt-4">
        <p className="gp-muted mb-3 text-sm">{t("settings.anotherBody")}</p>
        <Button asChild variant="outline"><Link to="/start?new=1">{t("settings.createAnother")}</Link></Button>
      </Card>
    </div>
  );
}
