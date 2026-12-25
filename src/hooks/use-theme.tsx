import { useEffect } from "react";
import { useAppStore } from "@/store/useAppStore";
import { shouldUseBatterySaver } from "@/lib/graphics-quality";

const APPEARANCE_KEY = "skillsync:data:v1";
/** If the app never starts, stop pretending to load after this long. */
const BOOT_LIMIT_MS = 8_000;

/**
 * Runs before first paint. It keeps the splash colour on screen until the app
 * has drawn, and reads the rendering-quality preference so there is no flash of
 * the wrong effects level.
 */
export const APPEARANCE_INIT_SCRIPT = `(function(){var el=document.documentElement;
el.classList.add("booting");setTimeout(function(){el.classList.remove("booting")},${BOOT_LIMIT_MS});
try{
  var quality="automatic",raw=window.localStorage.getItem(${JSON.stringify(APPEARANCE_KEY)});
  if(raw){var m=/"graphicsQuality":"(automatic|high-fidelity|battery-saver)"/.exec(raw);if(m)quality=m[1];}
  el.dataset.graphicsQuality=quality;
  var low=typeof navigator.hardwareConcurrency==="number"&&navigator.hardwareConcurrency<=4;
  var reduced=!!(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  el.classList.toggle("battery-saver",quality==="battery-saver"||reduced||(quality==="automatic"&&low));
}catch(e){}})();`;

/** Keeps the effects level in step with the setting and the system. */
export function ThemeManager() {
  const graphicsQuality = useAppStore((state) => state.preferences.graphicsQuality);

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
