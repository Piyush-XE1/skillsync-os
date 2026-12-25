import { useEffect, useState } from "react";
import { useAppStore, useHydrated } from "@/store/useAppStore";
import { shouldUseBatterySaver } from "@/lib/graphics-quality";
import { syncStatusBar } from "@/lib/status-bar";
import { resolveTheme, SYSTEM_DARK_KEY, watchSystemDark } from "@/lib/theme";

const APPEARANCE_KEY = "skillsync:data:v1";
/** If the app never starts, stop pretending to load after this long. */
const BOOT_LIMIT_MS = 8_000;

/**
 * Runs before first paint. It keeps the splash colour on screen until the app
 * has drawn, and reads the theme and rendering quality so there is no flash of
 * the wrong one.
 */
export const APPEARANCE_INIT_SCRIPT = `(function(){var el=document.documentElement;
el.classList.add("booting");setTimeout(function(){el.classList.remove("booting")},${BOOT_LIMIT_MS});
try{
  var quality="automatic",raw=window.localStorage.getItem(${JSON.stringify(APPEARANCE_KEY)});
  if(raw){var m=/"graphicsQuality":"(automatic|high-fidelity|battery-saver)"/.exec(raw);if(m)quality=m[1];}
  var a=raw&&/"appearance":"(light|dark|system)"/.exec(raw),look=a?a[1]:"light";
  if(look==="system"){var s=window.localStorage.getItem(${JSON.stringify(SYSTEM_DARK_KEY)});
    look=(s?s==="1":!!(window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches))?"dark":"light";}
  el.dataset.theme=look;
  el.dataset.graphicsQuality=quality;
  var low=typeof navigator.hardwareConcurrency==="number"&&navigator.hardwareConcurrency<=4;
  var reduced=!!(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  el.classList.toggle("battery-saver",quality==="battery-saver"||reduced||(quality==="automatic"&&low));
}catch(e){}})();`;

/** Keeps the theme and effects level in step with the setting and the system. */
export function ThemeManager() {
  const hydrated = useHydrated();
  const appearance = useAppStore((state) => state.preferences.appearance);
  const [systemDark, setSystemDark] = useState(false);
  const graphicsQuality = useAppStore((state) => state.preferences.graphicsQuality);

  useEffect(() => {
    if (appearance !== "system") return;
    return watchSystemDark(setSystemDark);
  }, [appearance]);

  useEffect(() => {
    // Until the saved setting is loaded, the init script's choice stands.
    if (!hydrated) return;
    document.documentElement.dataset.theme = resolveTheme(appearance, systemDark);
    syncStatusBar();
  }, [hydrated, appearance, systemDark]);

  useEffect(() => {
    const root = document.documentElement;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const applyGraphicsMode = () => {
      const saver = shouldUseBatterySaver(
        graphicsQuality,
        typeof navigator !== "undefined" ? navigator.hardwareConcurrency : undefined,
        reducedMotion.matches,
      );
      root.classList.toggle("battery-saver", saver);
      root.dataset.graphicsQuality = graphicsQuality;
    };
    applyGraphicsMode();
    reducedMotion.addEventListener("change", applyGraphicsMode);
    return () => reducedMotion.removeEventListener("change", applyGraphicsMode);
  }, [graphicsQuality]);

  return null;
}
