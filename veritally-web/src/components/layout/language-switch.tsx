"use client";

import { Languages } from "lucide-react";
import { useI18n } from "@/lib/i18n";

export function LanguageSwitch() {
  const { lang, setLang } = useI18n();

  return (
    <div
      className="lang-switch"
      role="group"
      aria-label={lang === "es" ? "Idioma" : "Language"}
    >
      <Languages size={13} strokeWidth={1.8} aria-hidden="true" />
      <button
        type="button"
        className={lang === "en" ? "active" : undefined}
        aria-pressed={lang === "en"}
        onClick={() => setLang("en")}
        title="English"
      >
        EN
      </button>
      <button
        type="button"
        className={lang === "es" ? "active" : undefined}
        aria-pressed={lang === "es"}
        onClick={() => setLang("es")}
        title="Español"
      >
        ES
      </button>
    </div>
  );
}
