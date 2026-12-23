import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Palette } from "lucide-react";
import type { DesignFormat, DesignRow } from "@shared/api";
import ServerGrid from "@/components/ServerGrid";
import { ErrorNote, PageHeader, formatDate } from "@/components/kit";
import { BrandFilter, MediaThumb } from "@/components/social/bits";
import { TEMPLATES } from "@/studio/doc";
import { useBrands, useSend } from "@/store/useResource";

export default function Studio() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { brands } = useBrands();
  const [brand, setBrand] = useState("all");
  const [format, setFormat] = useState<DesignFormat>("portrait");
  const [n, setN] = useState(0);
  const { run, error } = useSend();
  const b = brands.find((x) => String(x.id) === brand) ?? brands[0];
  const thumb = (d: DesignRow) => <MediaThumb media={d.preview_url ? { kind: "image", url: d.preview_url } : undefined} />;
  return (
    <div className="portal-page">
      <PageHeader title={t("nav.studio")} subtitle={t("studio.sub")} />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="gp-seg" role="radiogroup" aria-label={t("studio.format")}>
          {(["portrait", "square", "story"] as const).map((f) => <button key={f} type="button" role="radio" aria-checked={format === f} className={format === f ? "is-on" : ""} onClick={() => setFormat(f)}>{t(`format.${f}`)}</button>)}
        </div>
        <BrandFilter brands={brands} value={brand} onChange={setBrand} />
      </div>
      <div className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-4">
        {TEMPLATES.map((k, i) => {
          const colors = b?.kit.colors ?? [];
          return (
            <Link key={k} to={`/app/studio/new?template=${k}&format=${format}${b ? `&brand=${b.id}` : ""}`} className="gp-choice">
              <span className="grid h-24 place-items-center rounded-xl text-2xl" style={{ background: i % 2 ? colors[0] ?? "hsl(var(--brand) / 0.85)" : "hsl(var(--muted))" }} aria-hidden><Palette className={i % 2 ? "text-white" : "text-brand"} /></span>
              <strong className="text-sm">{t(`studio.template.${k}`)}</strong>
            </Link>
          );
        })}
      </div>
      <h2 className="mb-2 text-lg font-bold">{t("studio.mine")}</h2>
      <ErrorNote error={error} />
      <ServerGrid<DesignRow>
        grid="designs"
        reloadToken={n}
        rowKey={(d) => d.id}
        onRowClick={(d) => navigate(`/app/studio/${d.id}`)}
        emptyMessage={t("studio.empty")}
        columns={[
          { key: "name", label: t("studio.name"), sortable: true, sticky: true, render: (d) => <span className="flex items-center gap-3">{thumb(d)}<strong>{d.name}</strong></span> },
          { key: "format", label: t("studio.format"), render: (d) => t(`format.${d.format}`) },
          { key: "updated_at", label: t("studio.updated"), sortable: true, render: (d) => formatDate(d.updated_at, i18n.language, true) },
          { key: "x", label: "", render: (d) => <button type="button" className="gp-link-btn danger" onClick={(e) => { e.stopPropagation(); void run("delete", `/app/designs/${d.id}`).then((r) => r && setN((x) => x + 1)); }}>{t("common.delete")}</button> },
        ]}
        mobileCard={(d) => <Link to={`/app/studio/${d.id}`} className="flex items-center gap-3 p-2">{thumb(d)}<span><strong className="block">{d.name}</strong><span className="gp-muted text-xs">{t(`format.${d.format}`)} · {formatDate(d.updated_at, i18n.language)}</span></span></Link>}
      />
    </div>
  );
}
