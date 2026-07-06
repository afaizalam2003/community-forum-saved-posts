"use client";

import { locales } from "@/i18n/t";
import { ActingAsSelect } from "@/components/acting-as-select";
import { useI18n } from "@/components/providers";
import { Tabs } from "@/components/tabs";

export function TopBar() {
  const { locale, setLocale, t } = useI18n();

  return (
    <header className="masthead">
      <div className="masthead__inner">
        <span className="masthead__brand">
          <span className="masthead__glyph" aria-hidden="true">
            <svg width="14" height="22" viewBox="0 0 22 32">
              <path
                d="M2 1 h18 v29 l-9 -7.5 -9 7.5 z"
                fill="currentColor"
                stroke="none"
              />
            </svg>
          </span>
          <span className="masthead__title">{t("app.title")}</span>
        </span>
        <Tabs />
        <span className="masthead__spacer" />
        <div className="masthead__controls">
          <ActingAsSelect />
          <label className="control">
            {t("topbar.locale")}
            <select
              value={locale}
              onChange={(e) => {
                const next = e.target.value;
                if (next === "en" || next === "ar") setLocale(next);
              }}
            >
              {locales.map((l) => (
                <option key={l} value={l}>
                  {t(`locale.${l}`)}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
    </header>
  );
}
