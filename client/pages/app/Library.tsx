import { useState } from "react";
import { useTranslation } from "react-i18next";
import { tenantCan } from "@shared/api";
import { EmptyState, PageHeader } from "@/components/kit";
import MediaPicker from "@/components/social/MediaPicker";
import { useBrands, useMembership } from "@/store/useResource";

export default function Library() {
  const { t } = useTranslation();
  const role = useMembership()?.role;
  const { brands, loading } = useBrands();
  const [pick, setPick] = useState(0);
  const id = pick || brands[0]?.id;
  return (
    <div className="portal-page">
      <PageHeader title={t("nav.media")} subtitle={t("media.sub")} actions={brands.length > 1 ? <select aria-label={t("common.brand")} className="min-h-11 rounded-xl border border-input bg-card px-3" value={id} onChange={(e) => setPick(Number(e.target.value))}>{brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select> : null} />
      {id ? <MediaPicker key={id} brandId={id} grid="media" canWrite={tenantCan(role, "posts.write")} /> : loading ? null : <EmptyState title={t("brands.none")} body={t("brands.noneBody")} />}
    </div>
  );
}
