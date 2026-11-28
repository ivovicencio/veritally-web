"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type Lang = "en" | "es";
export type Locale = "en-US" | "es-AR";

const STORAGE_KEY = "veritally-lang";

/**
 * Idioma activo para módulos que no son componentes React (servicios, store).
 * Se mantiene sincronizado por el provider.
 */
let activeLang: Lang = "en";

export function currentLang(): Lang {
  return activeLang;
}

/** Traduce un par EN/ES desde código que no puede usar el hook. */
export function tr(en: string, es: string): string {
  return activeLang === "es" ? es : en;
}

type I18nValue = {
  lang: Lang;
  locale: Locale;
  setLang: (lang: Lang) => void;
  /** Devuelve el texto en el idioma activo: t("Overview", "Resumen"). */
  t: (en: string, es: string) => string;
};

const I18nContext = createContext<I18nValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");

  // Restaura la preferencia guardada después de hidratar (el SSR siempre es EN).
  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      // Sincroniza con el almacenamiento externo tras hidratar; el SSR siempre es EN.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (stored === "es" || stored === "en") setLangState(stored);
    } catch {
      // Almacenamiento no disponible: se mantiene el idioma por defecto.
    }
  }, []);

  useEffect(() => {
    activeLang = lang;
    document.documentElement.lang = lang;
  }, [lang]);

  const value = useMemo<I18nValue>(
    () => ({
      lang,
      locale: lang === "es" ? "es-AR" : "en-US",
      setLang: (next) => {
        activeLang = next;
        setLangState(next);
        try {
          window.localStorage.setItem(STORAGE_KEY, next);
        } catch {
          // Almacenamiento no disponible: la sesión sigue en memoria.
        }
      },
      t: (en, es) => (lang === "es" ? es : en),
    }),
    [lang],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const context = useContext(I18nContext);
  if (!context) throw new Error("useI18n must be used within LanguageProvider");
  return context;
}
