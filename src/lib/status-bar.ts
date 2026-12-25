import { nativeSetTheme } from "@/lib/native/bridge";

/** Page colour behind the WebView; matches --background without an area. */
export const PAGE_COLOR = "#eef1ff";
/** Colour of the splash screen and the Home hero. */
export const BRAND_COLOR = "#3346ff";

export type StatusBarTone = "on-brand" | "on-page";
let current: StatusBarTone | null = null;

/** White status-bar icons over the cobalt hero, dark ones over ordinary pages. */
export function setStatusBar(tone: StatusBarTone): void {
  if (tone === current || typeof document === "undefined") return;
  current = tone;
  document.documentElement.dataset.statusBar = tone;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", tone === "on-brand" ? BRAND_COLOR : PAGE_COLOR);
  void nativeSetTheme(tone === "on-brand" ? "dark" : "light", PAGE_COLOR);
}
