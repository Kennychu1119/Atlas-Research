"use client";

import { Languages } from "lucide-react";
import { useLocale } from "@/i18n/locale-provider";

export function LanguageSwitch({ variant = "dark" }: { variant?: "dark" | "light" }) {
  const { locale, setLocale, t } = useLocale();
  return (
    <div aria-label={t("language")} className={`language-switch language-switch--${variant}`} role="group">
      <Languages aria-hidden="true" size={14} />
      <button aria-pressed={locale === "zh"} onClick={() => setLocale("zh")} type="button">中</button>
      <span>/</span>
      <button aria-pressed={locale === "en"} onClick={() => setLocale("en")} type="button">EN</button>
    </div>
  );
}
