"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSaved } from "@/hooks/use-saved";
import { formatNumber } from "@/i18n/t";
import { useI18n } from "@/components/providers";

export function Tabs() {
  const pathname = usePathname();
  const { locale, t } = useI18n();
  const saved = useSaved();

  // Exact count only when the whole list is loaded; hide it mid-pagination
  // rather than show a wrong number.
  const savedCount =
    saved.data && !saved.hasNextPage
      ? saved.data.pages.reduce((n, page) => n + page.items.length, 0)
      : null;

  const tabs = [
    { href: "/feed", label: t("tabs.feed") },
    { href: "/saved", label: t("tabs.saved") },
  ];

  return (
    <nav className="tabs" aria-label={t("app.title")}>
      {tabs.map((tab) => {
        const active = pathname.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={`tabs__tab${active ? " is-active" : ""}`}
            aria-current={active ? "page" : undefined}
          >
            {tab.label}
            {tab.href === "/saved" && savedCount !== null && savedCount > 0 && (
              <span className="tabs__count">
                {formatNumber(savedCount, locale)}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
