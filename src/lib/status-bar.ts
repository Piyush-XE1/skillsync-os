import { nativeSetTheme } from "@/lib/native/bridge";

/** Page colour behind the WebView; matches --background without an area. */
export const PAGE_COLORS = { light: "#eef1ff", dark: "#0b0c11" } as const;
/** Colour of the splash screen and the Home hero. */
export const BRAND_COLOR = "#3346ff";
/** Home header in the dark theme; matches --hero. */
const DARK_HERO_COLOR = "#12162f";

export type StatusBarTone = "on-brand" | "on-page";
let current: StatusBarTone | null = null;

/** White status-bar icons over the cobalt hero; over pages, whatever the theme needs. */
export function setStatusBar(tone: StatusBarTone): void {
  if (tone === current || typeof document === "undefined") return;
  current = tone;
  syncStatusBar();
}

/** Sends the bars their colours again, after the theme has changed. */
export function syncStatusBar(): void {
  if (!current) return;
  const root = document.documentElement;
  const dark = root.dataset.theme === "dark";
  const page = PAGE_COLORS[dark ? "dark" : "light"];
  const onBrand = current === "on-brand";
  root.dataset.statusBar = current;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", onBrand ? (dark ? DARK_HERO_COLOR : BRAND_COLOR) : page);
  void nativeSetTheme(onBrand || dark ? "dark" : "light", page);
}
