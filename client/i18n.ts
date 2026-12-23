/** Portal translations (workspace, Command Center, wizard). The marketing pages use the typed `@/lib/i18n`. */
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import en from "./locales/portal/en.json";
import es from "./locales/portal/es.json";

export const LANG_KEY = "gp_lang";
void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: { en: { translation: en }, es: { translation: es } },
    fallbackLng: "en",
    supportedLngs: ["en", "es"],
    nonExplicitSupportedLngs: true,
    interpolation: { escapeValue: false },
    detection: { order: ["localStorage", "navigator"], caches: ["localStorage"], lookupLocalStorage: LANG_KEY },
    // Tests render in English regardless of the machine locale.
    lng: import.meta.env?.MODE === "test" ? "en" : undefined,
  });

export const syncDocumentLang = () => {
  if (typeof document !== "undefined") document.documentElement.lang = i18n.language?.startsWith("es") ? "es-MX" : "en";
};
i18n.on("languageChanged", syncDocumentLang);
export default i18n;
