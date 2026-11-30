"use client";

import { useI18n, type Lang } from "@/lib/i18n";

export function LanguageSwitch({ light = false }: { light?: boolean }) {
  const { lang, setLang, t } = useI18n();

  function pick(next: Lang) {
    if (next === lang) return;
    setLang(next);
  }

  return (
    <div
      className="inline-flex overflow-hidden rounded-xl border text-sm font-bold"
      style={{
        borderColor: light ? "rgba(255,250,242,0.35)" : "var(--line)",
        color: light ? "#fffaf2" : "var(--ink)",
      }}
      role="group"
      aria-label={t("language")}
    >
      <button
        type="button"
        className="px-3 py-2"
        style={{
          background: lang === "ar" ? (light ? "rgba(255,250,242,0.2)" : "rgba(139,69,24,0.12)") : "transparent",
        }}
        onClick={() => pick("ar")}
      >
        {t("arabic")}
      </button>
      <button
        type="button"
        className="px-3 py-2"
        style={{
          background: lang === "fr" ? (light ? "rgba(255,250,242,0.2)" : "rgba(139,69,24,0.12)") : "transparent",
          borderInlineStart: `1px solid ${light ? "rgba(255,250,242,0.35)" : "var(--line)"}`,
        }}
        onClick={() => pick("fr")}
      >
        {t("french")}
      </button>
    </div>
  );
}
