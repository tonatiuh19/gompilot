import { useNavigate, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { PenSquare } from "lucide-react";
import { POST_STATUSES, POST_TYPES, tenantCan, type PostRow } from "@shared/api";
import ServerGrid from "@/components/ServerGrid";
import { PageHeader, StatusBadge, formatDate } from "@/components/kit";
import { MediaThumb, PostNetworks, TypeIcon } from "@/components/social/bits";
import { Button } from "@/components/ui/button";
import type { DataGridColumn } from "@/components/ui/data-grid";
import { useBrands, useMembership } from "@/store/useResource";
import { PostLine } from "./Dashboard";

export default function Posts() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const role = useMembership()?.role;
  const { brands } = useBrands();
  const columns: DataGridColumn<PostRow>[] = [
    { key: "caption", label: t("posts.col.post"), sticky: true, render: (p) => <span className="flex max-w-72 items-center gap-3"><MediaThumb media={p.media[0]} /><span className="truncate font-semibold">{p.caption || t("posts.noCaption")}</span></span> },
    { key: "brand", label: t("common.brand"), sortable: true, render: (p) => p.brand_name },
    { key: "networks", label: t("posts.col.networks"), render: (p) => <PostNetworks post={p} /> },
    { key: "post_type", label: t("posts.col.type"), render: (p) => <span className="inline-flex items-center gap-1.5"><TypeIcon type={p.post_type} /> {t(`postType.${p.post_type}`)}</span> },
    { key: "status", label: t("common.status"), sortable: true, render: (p) => <StatusBadge value={p.status} /> },
    { key: "scheduled_at", label: t("posts.col.when"), sortable: true, render: (p) => formatDate(p.scheduled_at, i18n.language, true, p.brand_timezone) },
    { key: "created_by_name", label: t("posts.col.author"), render: (p) => p.created_by_name ?? "–" },
  ];
  return (
    <div className="portal-page">
      <PageHeader title={t("nav.posts")} subtitle={t("posts.sub")} actions={tenantCan(role, "posts.write") ? <Button asChild className="gp-btn-primary"><Link to="/app/posts/new"><PenSquare /> {t("nav.newPost")}</Link></Button> : null} />
      <ServerGrid<PostRow>
        grid="posts"
        columns={columns}
        rowKey={(p) => p.id}
        onRowClick={(p) => navigate(`/app/posts/${p.id}`)}
        searchPlaceholder={t("posts.search")}
        emptyMessage={t("posts.empty")}
        filters={[
          { key: "status", label: t("common.status"), options: POST_STATUSES.map((v) => ({ value: v, label: t(`status.${v}`) })) },
          { key: "post_type", label: t("posts.col.type"), options: POST_TYPES.map((v) => ({ value: v, label: t(`postType.${v}`) })) },
          ...(brands.length > 1 ? [{ key: "brand", label: t("common.brand"), options: brands.map((b) => ({ value: String(b.id), label: b.name })) }] : []),
        ]}
        mobileCard={(p) => <PostLine post={p} />}
      />
    </div>
  );
}
