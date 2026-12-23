import "./global.css";

import { lazy, Suspense } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { SiteLayout } from "./components/layout/SiteLayout";
import { installChunkReloadHandler, lazyImport } from "./lib/chunkReload";
import Index from "./pages/Index";
import Product from "./pages/Product";
import Studio from "./pages/Studio";
import Agencies from "./pages/Agencies";
import Pricing from "./pages/Pricing";
import Legal from "./pages/Legal";
import Placeholder from "./pages/Placeholder";
import SeoHead from "./seo/SeoHead";
import { PORTAL } from "./seo/pages";

const PortalApp = lazy(lazyImport(() => import("./portal/PortalApp")));

/** The marketing site ships in the entry bundle; the portal (store, i18n, app pages) loads on demand. */
export function App() {
  const { pathname, search } = useLocation();
  if (PORTAL.test(pathname)) {
    return (
      <Suspense fallback={<div className="min-h-dvh" role="status" aria-busy="true" />}>
        <PortalApp />
      </Suspense>
    );
  }
  return (
    <Routes>
      {(["/", "/es"] as const).map((base) => (
        <Route key={base} path={base} element={<SiteLayout />}>
          <Route index element={<Index />} />
          <Route path="product" element={<Product />} />
          <Route path="studio" element={<Studio />} />
          <Route path="agencies" element={<Agencies />} />
          <Route path="pricing" element={<Pricing />} />
          <Route path="login" element={<Navigate to="/login?lang=es" replace />} />
          <Route path="signup" element={<Navigate to={`/start${search || `?lang=${base === "/es" ? "es" : "en"}`}`} replace />} />
          <Route path="privacy" element={<Legal page="privacy" />} />
          <Route path="terms" element={<Legal page="terms" />} />
          <Route path="data-deletion" element={<Legal page="dataDeletion" />} />
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<Placeholder page="notFound" />} />
        </Route>
      ))}
    </Routes>
  );
}

const root = typeof document !== "undefined" ? document.getElementById("root") : null;
if (root) {
  installChunkReloadHandler();
  const app = (
    <BrowserRouter>
      <SeoHead />
      <App />
    </BrowserRouter>
  );
  // Public pages arrive already rendered (scripts/prerender.ts). Anything else (portal, 404, dev server) renders here.
  if (root.dataset.path === window.location.pathname) hydrateRoot(root, app);
  else createRoot(root).render(app);
}
