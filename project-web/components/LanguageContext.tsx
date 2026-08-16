import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";
import { useTranslation } from "react-i18next";
import "@utils/i18n";

export type Language = "ar" | "en" | "fr";

interface LanguageContextType {
  language: Language;
  setLanguageTo: (lang: Language) => void;
  dir: "rtl" | "ltr";
}

const LanguageContext = createContext<LanguageContextType | undefined>(
  undefined,
);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const { i18n: i18nInstance } = useTranslation();
  const normalizeLang = (lng: string): Language => {
    const code = (lng || "en").slice(0, 2).toLowerCase();
    return code === "ar" || code === "fr" ? (code as Language) : "en";
  };

  const [language, setLanguageSt] = useState<Language>(() =>
    normalizeLang(i18nInstance.language),
  );
  const [dir, setDir] = useState<"rtl" | "ltr">(() =>
    normalizeLang(i18nInstance.language) === "ar" ? "rtl" : "ltr",
  );

  useEffect(() => {
    const currentLang = normalizeLang(i18nInstance.language);
    setLanguageSt(currentLang);
    const newDir = currentLang === "ar" ? "rtl" : "ltr";
    setDir(newDir);
    document.documentElement.dir = newDir;
    document.documentElement.lang = currentLang;

    // Listen for language changes
    const handleLanguageChanged = (lng: string) => {
      const newLang = normalizeLang(lng);
      setLanguageSt(newLang);
      const updatedDir = newLang === "ar" ? "rtl" : "ltr";
      setDir(updatedDir);
      document.documentElement.dir = updatedDir;
      document.documentElement.lang = newLang;
    };

    i18nInstance.on("languageChanged", handleLanguageChanged);

    return () => {
      i18nInstance.off("languageChanged", handleLanguageChanged);
    };
  }, [i18nInstance]);

  const setLanguageTo = useCallback(
    (lang: Language) => {
      const normalized = normalizeLang(lang);
      i18nInstance.changeLanguage(normalized);
      localStorage.setItem("language", normalized);
    },
    [i18nInstance],
  );

  return (
    <LanguageContext.Provider value={{ language, setLanguageTo, dir }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("LanguageProvider is required");
  }
  return context;
}
