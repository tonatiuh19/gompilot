import { useEffect, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { track } from "@/lib/track";
import { Footer } from "./Footer";
import { Logo } from "./Logo";

export function SiteLayout() {
  const { t, to, locale, switchPath } = useI18n();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
  }, [pathname]);

  useEffect(() => {
    document.documentElement.lang = locale === "es" ? "es-MX" : "en";
    document.title = t.meta.title;
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute("content", t.meta.description);
  }, [locale, t]);

  const links = [
    { label: t.nav.product, path: "/product" },
    { label: t.nav.studio, path: "/studio" },
    { label: t.nav.agencies, path: "/agencies" },
    { label: t.nav.pricing, path: "/pricing" },
  ];
  const navLink =
    "rounded-full px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground";

  return (
    <div className="relative min-h-screen overflow-x-clip">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-60 focus:rounded-full focus:bg-foreground focus:px-4 focus:py-2 focus:text-background"
      >
        {t.skip}
      </a>

      <header className="absolute inset-x-0 top-0 z-40 px-3 pt-3 sm:px-6 sm:pt-5">
        <nav
          aria-label={t.nav.label}
          className="glass mx-auto max-w-7xl rounded-[1.75rem] px-3 py-2 sm:px-4"
        >
          <div className="flex items-center justify-between gap-2">
            <Link to={to("/")} aria-label={t.nav.home} className="rounded-full">
              <Logo />
            </Link>
            <div className="hidden items-center gap-1 lg:flex">
              {links.map((link) => (
                <Link key={link.path} to={to(link.path)} className={navLink}>
                  {link.label}
                </Link>
              ))}
            </div>
            <div className="flex items-center gap-1 sm:gap-2">
              <Link
                to={switchPath}
                aria-label={t.footer.switchLabel}
                lang={locale === "es" ? "en" : "es"}
                className={`${navLink} hidden sm:block`}
              >
                {t.switchShort}
              </Link>
              <Link to={to("/login")} className={`${navLink} hidden md:block`}>
                {t.nav.login}
              </Link>
              <Link
                to={to("/signup")}
                onClick={() => track("cta_start_free", { place: "nav" })}
                className="whitespace-nowrap rounded-full bg-brand px-4 py-2 text-sm font-bold text-white transition-transform hover:scale-[1.03]"
              >
                {t.nav.start}
              </Link>
              <button
                type="button"
                className="grid size-10 place-items-center rounded-full lg:hidden"
                aria-expanded={open}
                aria-controls="mobile-menu"
                aria-label={open ? t.nav.closeMenu : t.nav.openMenu}
                onClick={() => setOpen(!open)}
              >
                {open ? <X size={20} /> : <Menu size={20} />}
              </button>
            </div>
          </div>
          {open && (
            <div id="mobile-menu" className="grid gap-1 py-3 lg:hidden">
              {[...links, { label: t.nav.login, path: "/login" }].map((link) => (
                <Link key={link.path} to={to(link.path)} className={navLink}>
                  {link.label}
                </Link>
              ))}
              <Link to={switchPath} className={navLink}>
                {t.footer.switchLabel}
              </Link>
            </div>
          )}
        </nav>
      </header>

      <main id="main">
        <Outlet />
      </main>

      <Footer />
    </div>
  );
}
