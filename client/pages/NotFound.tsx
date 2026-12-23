import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { EmptyState } from "@/components/kit";
import { Button } from "@/components/ui/button";

/** Unknown pages inside the portal. The marketing site has its own (Placeholder). */
export default function NotFound() {
  const { t } = useTranslation();
  return (
    <div className="portal-page">
      <EmptyState title={t("notFound.title")} body={t("notFound.body")} action={<Button asChild><Link to=".." relative="path">{t("common.back")}</Link></Button>} />
    </div>
  );
}
