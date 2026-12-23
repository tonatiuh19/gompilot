import { useLocation } from "react-router-dom";
import { en } from "@/locales/en";
import { es } from "@/locales/es";

export function useI18n() {
  const { pathname } = useLocation();
  const isEs = pathname === "/es" || pathname.startsWith("/es/");
  const prefix = isEs ? "/es" : "";
  const basePath = isEs ? pathname.slice(3) || "/" : pathname;

  return {
    locale: isEs ? "es" : "en",
    t: isEs ? es : en,
    to: (path: string) => (path === "/" ? prefix || "/" : `${prefix}${path}`),
    switchPath: isEs ? basePath : `/es${basePath === "/" ? "" : basePath}`,
  };
}
