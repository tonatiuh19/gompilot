import { useEffect } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { InvitePreview } from "@shared/api";
import { Brand, ErrorNote, Spinner } from "@/components/kit";
import OtpAuthCard from "@/components/OtpAuthCard";
import { Button } from "@/components/ui/button";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchMe, logout, setActiveTenantLocal } from "@/store/slices/authSlice";
import { useResource, useSend } from "@/store/useResource";

export default function Invite() {
  const { token } = useParams();
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { user, bootstrapped } = useAppSelector((s) => s.auth);
  const { data, loading, error } = useResource<{ invite: InvitePreview }>(`/invites/${token}`);
  const { run, busy, error: sendErr } = useSend();
  useEffect(() => {
    if (!bootstrapped) void dispatch(fetchMe());
  }, [bootstrapped, dispatch]);
  const inv = data?.invite;
  const wrong = user && inv && user.email.toLowerCase() !== inv.email.toLowerCase();
  const accept = async () => {
    const r = await run<{ tenant_id: number }>("post", `/invites/${token}/accept`);
    if (!r) return;
    await dispatch(fetchMe());
    dispatch(setActiveTenantLocal(r.tenant_id));
    navigate("/app", { replace: true });
  };
  return (
    <main className="gp-wiz grid place-items-center px-4 py-10">
      <div className="w-full max-w-md">
        <Link to="/" className="mb-6 flex justify-center" aria-label="Gompilot"><Brand /></Link>
        {(loading && !inv) || !bootstrapped ? <p className="text-center"><Spinner label={t("common.loading")} /></p> : null}
        <ErrorNote error={error ?? sendErr} />
        {inv && bootstrapped ? (
          <>
            <section className="gp-card mb-4 text-center">
              <h1 className="font-display text-3xl">{t("invite.title", { workspace: inv.tenant_name })}</h1>
              <p className="gp-muted mt-2">{t("invite.sub", { by: inv.invited_by, role: t(`role.${inv.role}`) })}</p>
              {wrong ? (
                <div className="mt-4 grid gap-3"><p className="gp-error">{t("invite.wrong", { email: inv.email, current: user.email })}</p><Button variant="outline" onClick={() => void dispatch(logout())}>{t("invite.switch")}</Button></div>
              ) : user ? (
                <Button className="gp-btn-primary mt-4" disabled={busy} onClick={() => void accept()}>{t("invite.accept")}</Button>
              ) : null}
            </section>
            {!user ? <OtpAuthCard askName defaultEmail={inv.email} title={t("invite.signIn")} subtitle={t("invite.signInSub", { email: inv.email })} /> : null}
          </>
        ) : null}
      </div>
    </main>
  );
}
