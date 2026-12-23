/** Shared by the workspace and the Command Center. */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { Locale } from "@shared/api";
import { Card, ErrorNote, Field, PageHeader, Toast } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { updateProfile } from "@/store/slices/authSlice";

export default function Profile() {
  const { t, i18n } = useTranslation();
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user);
  const [name, setName] = useState(user?.full_name ?? "");
  const [locale, setLocale] = useState<Locale>(i18n.language.startsWith("es") ? "es" : "en");
  const [state, setState] = useState<{ ok?: boolean; error?: string; busy?: boolean }>({});
  return (
    <div className="portal-page">
      <PageHeader title={t("nav.profile")} subtitle={user?.email} />
      {state.ok ? <Toast onClose={() => setState({})}>{t("common.saved")}</Toast> : null}
      <Card>
        <form className="gp-form max-w-md" onSubmit={async (e) => {
          e.preventDefault();
          setState({ busy: true });
          const r = await dispatch(updateProfile({ full_name: name.trim(), locale }));
          if (updateProfile.fulfilled.match(r)) {
            void i18n.changeLanguage(locale);
            setState({ ok: true });
          } else setState({ error: r.payload ?? "errors.server" });
        }}>
          <Field label={t("auth.yourName")}><input value={name} maxLength={120} autoComplete="name" onChange={(e) => setName(e.target.value)} /></Field>
          <Field label={t("profile.language")} hint={t("profile.languageHint")}><select value={locale} onChange={(e) => setLocale(e.target.value as Locale)}><option value="en">English</option><option value="es">Español</option></select></Field>
          <ErrorNote error={state.error} />
          <Button type="submit" className="justify-self-start" disabled={state.busy || !name.trim()}>{t("common.save")}</Button>
        </form>
      </Card>
    </div>
  );
}
