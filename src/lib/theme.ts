import type { Preferences } from "@/lib/schema";
import { nativeSystemDark } from "@/lib/native/bridge";

export type Appearance = Preferences["appearance"];
export type Theme = "light" | "dark";

/** Last known phone setting, so "Match phone" starts right before Android answers. */
export const SYSTEM_DARK_KEY = "skillsync:system-dark";
/** Sent by MainActivity when the phone switches; `detail` is true for dark. */
export const SYSTEM_THEME_EVENT = "skillsync:system-theme";

export function resolveTheme(appearance: Appearance, systemDark: boolean): Theme {
  if (appearance === "system") return systemDark ? "dark" : "light";
  return appearance;
}

function readCachedSystemDark(): boolean {
  try {
    const cached = window.localStorage.getItem(SYSTEM_DARK_KEY);
    if (cached) return cached === "1";
  } catch {
    // Blocked storage: ask the browser below.
  }
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
}

/**
 * Reports the phone's dark mode now and on every change. The WebView always
 * claims "light", because the app window is light, so Android is asked directly.
 */
export function watchSystemDark(onChange: (dark: boolean) => void): () => void {
  let stopped = false;
  let native = false;
  const report = (dark: boolean) => {
    if (stopped) return;
    try {
      window.localStorage.setItem(SYSTEM_DARK_KEY, dark ? "1" : "0");
    } catch {
      // Only a start-up hint; nothing is lost without it.
    }
    onChange(dark);
  };
  const query = window.matchMedia?.("(prefers-color-scheme: dark)");
  const fromBrowser = () => {
    if (!native && query) report(query.matches);
  };
  const fromAndroid = (event: Event) => {
    native = true;
    report((event as CustomEvent<unknown>).detail === true);
  };

  onChange(readCachedSystemDark());
  query?.addEventListener("change", fromBrowser);
  window.addEventListener(SYSTEM_THEME_EVENT, fromAndroid);
  void nativeSystemDark().then((dark) => {
    if (dark === null) return fromBrowser();
    native = true;
    report(dark);
  });
  return () => {
    stopped = true;
    query?.removeEventListener("change", fromBrowser);
    window.removeEventListener(SYSTEM_THEME_EVENT, fromAndroid);
  };
}
