import { useEffect, useState } from "react";
import { SkillSyncMark } from "@/components/brand/SkillSyncLogo";
import { useAppStore, useHydrated } from "@/store/useAppStore";
import { useUiStore } from "@/store/useUiStore";

/** First launch and replays: the halves part, turn and lock, then the name. */
const FULL_MS = 1_900;
/** Battery saver or reduced motion: the finished picture, briefly. */
const STILL_MS = 420;
/** Every other start: only as long as Home needs to draw behind the cover. */
const QUICK_MS = 90;
const LIFT_MS = 460;
/** Whatever happens to fonts, frames or storage, the cover is gone by then. */
const MAX_WAIT_MS = 4_000;

type Sequence = "full" | "still" | "quick";
type Phase = "covering" | "lifting" | "gone";

/** Two frames after this the page behind the cover has been painted. */
function painted(): Promise<void> {
  return new Promise((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  );
}

/** Only on request: the sequence is transforms alone, cheap enough for any phone. */
function isStill() {
  return (
    useAppStore.getState().preferences.graphicsQuality === "battery-saver" ||
    (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false)
  );
}

/**
 * Takes over from the native splash with the same mark in the same place, so
 * the hand-over is invisible, then lifts away to show the app.
 */
export function AppLaunchScreen() {
  const hydrated = useHydrated();
  const replayToken = useUiStore((state) => state.launchReplayToken);
  const [phase, setPhase] = useState<Phase>("covering");
  const [sequence, setSequence] = useState<Sequence>("quick");

  useEffect(() => {
    const root = document.documentElement;
    const timers: number[] = [];
    const after = (ms: number, run: () => void) => timers.push(window.setTimeout(run, ms));
    let left = false;
    let disposed = false;

    const firstLaunch =
      replayToken === 0 && !useAppStore.getState().preferences.hasCompletedFirstLaunch;
    const still = isStill();
    const next: Sequence = replayToken > 0 || firstLaunch ? (still ? "still" : "full") : "quick";

    const leave = () => {
      if (left || disposed) return;
      left = true;
      root.classList.remove("booting");
      setPhase("lifting");
      after(still ? 0 : LIFT_MS, () => {
        setPhase("gone");
        if (hydrated && firstLaunch) {
          useAppStore.getState().updatePreferences({ hasCompletedFirstLaunch: true });
        }
      });
    };

    setPhase("covering");
    after(MAX_WAIT_MS, leave);
    if (hydrated) {
      setSequence(next);
      const shown = next === "full" ? FULL_MS : next === "still" ? STILL_MS : QUICK_MS;
      const minimum = new Promise<void>((resolve) => after(shown, resolve));
      void Promise.all([minimum, painted()]).then(leave);
    }

    return () => {
      disposed = true;
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, [hydrated, replayToken]);

  if (phase === "gone") return null;

  return (
    <div
      aria-hidden="true"
      data-sequence={sequence}
      data-phase={phase}
      className="launch-cover block-brand pointer-events-none fixed inset-x-0 top-0 z-[95] select-none"
    >
      <div className="launch-stage flex h-[100dvh] items-center justify-center">
        <SkillSyncMark size={96} className="launch-mark" />
        {sequence === "quick" ? null : (
          <div className="launch-words absolute inset-x-0 top-[calc(50dvh+84px)] px-6 text-center">
            <div className="ssx-launch-title text-[40px] font-extrabold leading-none tracking-[-0.045em]">
              SkillSync
            </div>
            <p className="ssx-launch-copy mt-3 text-[16px] font-medium text-muted-foreground">
              Everything you are working on, in one place.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
