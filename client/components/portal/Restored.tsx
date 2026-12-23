import { useTranslation } from "react-i18next";

/** Shown when an editor opens with work that was never saved. */
export function Restored({ onDiscard }: { onDiscard: () => void }) {
  const { t } = useTranslation();
  return (
    <p className="gp-note mb-4 flex flex-wrap items-center justify-between gap-2" role="status">
      <span>{t("common.restored")}</span>
      <button type="button" className="gp-link-btn" onClick={onDiscard}>{t("common.startOver")}</button>
    </p>
  );
}
