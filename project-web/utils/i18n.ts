import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector/cjs";

// Import shared translation files (main + admin keys merged)
import enTranslation from "../public/locales/en/translation.json";
import arTranslation from "../public/locales/ar/translation.json";
import frTranslation from "../public/locales/fr/translation.json";

const resources = {
  en: {
    translation: enTranslation,
  },
  ar: {
    translation: arTranslation,
  },
  fr: {
    translation: frTranslation,
  },
};

const savedLanguage = localStorage.getItem("language");
const initialLng = savedLanguage && ["en", "fr", "ar"].includes(savedLanguage.slice(0, 2))
  ? savedLanguage.slice(0, 2)
  : undefined;

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    supportedLngs: ["en", "fr", "ar"],
    nonExplicitSupportedLngs: true,
    load: "languageOnly",
    fallbackLng: "en",
    ...(initialLng ? { lng: initialLng } : {}),

    interpolation: {
      escapeValue: false, // React already escapes values
    },

    detection: {
      order: ["localStorage", "navigator", "htmlTag"],
      caches: ["localStorage"],
      lookupLocalStorage: "language",
    },

    react: {
      useSuspense: false, // Disable suspense mode
    },
  });

export default i18n;
