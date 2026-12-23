import { useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Brand } from "@/components/kit";
import OtpAuthCard from "@/components/OtpAuthCard";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchMe } from "@/store/slices/authSlice";

/** Only same-site app paths: `?next=` must never send someone to another website. */
export function safeNext(next: string | null): string | null {
  return next && /^\/(app|admin|start|invite)(\/|$|\?)/.test(next) && !next.includes("\\") ? next : null;
}

export default function Login() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { user, bootstrapped } = useAppSelector((s) => s.auth);
  useEffect(() => {
    if (!bootstrapped) void dispatch(fetchMe());
  }, [bootstrapped, dispatch]);
  useEffect(() => {
    if (!user) return;
    navigate(safeNext(params.get("next")) ?? (user.memberships.length ? "/app" : user.platform_role ? "/admin" : "/start"), { replace: true });
  }, [user, navigate, params]);
  return (
    <main className="gp-wiz grid place-items-center px-4 py-10">
      <div className="w-full max-w-md">
        <Link to="/" className="mb-6 flex justify-center" aria-label="Gompilot"><Brand /></Link>
        <OtpAuthCard />
        <p className="mt-5 text-center text-sm">{t("auth.newHere")} <Link className="gp-link-btn" to="/start">{t("auth.start")}</Link></p>
      </div>
    </main>
  );
}
