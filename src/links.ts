// Canonical external links for the desktop wallpaper info popover.
import type { LocaleId } from "./engine/types.ts";

const OFFICIAL_LOCALE_PATH: Record<LocaleId, string> = {
  "zh-TW": "/",
  "zh-CN": "/zh-cn/",
  en: "/en/",
  ja: "/ja/",
};

/** Build the official site play URL matching sr-web locale routes. */
export function buildOfficialPlayUrl(
  locale: LocaleId,
  source = "sr_wallpaper",
  medium = "in_game",
): string {
  const path = OFFICIAL_LOCALE_PATH[locale] ?? "/";
  return `https://sr.hoshivel.com${path}?utm_source=${encodeURIComponent(source)}&utm_medium=${encodeURIComponent(medium)}#play`;
}

/** Build the browser demo URL with locale and attribution query parameters. */
export function buildDemoUrl(
  locale: LocaleId,
  source = "sr_wallpaper",
  medium = "in_game",
): string {
  return `https://demo.sr.hoshivel.com/?lang=${encodeURIComponent(locale)}&utm_source=${encodeURIComponent(source)}&utm_medium=${encodeURIComponent(medium)}`;
}

export const ECOSYSTEM_LINKS = [
  { id: "mc", href: "https://github.com/Hoshivel/sr-mc" },
  { id: "mini", href: "https://github.com/Hoshivel/sr-mini" },
  { id: "dst", href: "https://github.com/Hoshivel/sr-dst" },
  { id: "balatro", href: "https://github.com/Hoshivel/sr-balatro" },
  { id: "mindustry", href: "https://github.com/Hoshivel/sr-mindustry" },
] as const;
