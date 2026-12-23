import { Link } from "react-router-dom";
import { useI18n } from "@/lib/i18n";
import { track } from "@/lib/track";
import { Logo } from "./Logo";

const linkClass =
  "rounded-md text-sm text-background/75 transition-colors hover:text-background";
const headingClass =
  "text-xs font-bold uppercase tracking-[0.14em] text-background/55";

export function Footer() {
  const { t, to, locale, switchPath } = useI18n();

  const platform = [
    { label: t.nav.product, path: "/product" },
    { label: t.nav.studio, path: "/studio" },
    { label: t.nav.agencies, path: "/agencies" },
    { label: t.nav.pricing, path: "/pricing" },
  ];
  const account = [
    { label: t.nav.login, path: "/login" },
    { label: t.nav.start, path: "/signup" },
  ];
  const legal = [
    { label: t.placeholder.pages.privacy, path: "/privacy" },
    { label: t.placeholder.pages.terms, path: "/terms" },
    { label: t.placeholder.pages.dataDeletion, path: "/data-deletion" },
  ];

  return (
    <footer className="bg-foreground px-5 pb-8 pt-14 text-background">
      <div className="mx-auto grid max-w-7xl gap-10 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm text-background/75">
            {t.footer.tagline}
          </p>
        </div>

        <nav aria-label={t.footer.platform}>
          <p className={headingClass}>{t.footer.platform}</p>
          <ul className="mt-4 grid gap-3">
            {platform.map((link) => (
              <li key={link.path}>
                <Link to={to(link.path)} className={linkClass}>
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label={t.footer.account}>
          <p className={headingClass}>{t.footer.account}</p>
          <ul className="mt-4 grid gap-3">
            {account.map((link) => (
              <li key={link.path}>
                <Link
                  to={to(link.path)}
                  onClick={
                    link.path === "/signup"
                      ? () => track("cta_start_free", { place: "footer" })
                      : undefined
                  }
                  className={linkClass}
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label={t.footer.legal}>
          <p className={headingClass}>{t.footer.legal}</p>
          <ul className="mt-4 grid gap-3">
            {legal.map((link) => (
              <li key={link.path}>
                <Link to={to(link.path)} className={linkClass}>
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="mx-auto mt-12 flex max-w-7xl flex-col gap-4 border-t border-background/15 pt-6 text-sm text-background/65 sm:flex-row sm:items-center sm:justify-between">
        {/* The built page can be from last year. */}
        <p suppressHydrationWarning>
          © {new Date().getFullYear()} Gompilot. {t.footer.rights}
        </p>
        <div className="flex items-center gap-3">
          <span className={headingClass}>{t.footer.language}</span>
          <Link
            to={switchPath}
            lang={locale === "es" ? "en" : "es"}
            className={linkClass}
          >
            {t.footer.switchLabel}
          </Link>
        </div>
      </div>
    </footer>
  );
}
