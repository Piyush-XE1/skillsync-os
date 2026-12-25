import { useEffect, useState } from "react";
import { SkillSyncLogo } from "@/components/brand/SkillSyncLogo";
import { useAppStore, useHydrated } from "@/store/useAppStore";
import { useUiStore } from "@/store/useUiStore";
import { shouldUseBatterySaver } from "@/lib/graphics-quality";

const FULL_TIMELINE_MS = 2_050;
const REDUCED_TIMELINE_MS = 420;
const FULL_EXIT_MS = 280;
const REDUCED_EXIT_MS = 1;
const FAST_WARMUP_MS = 145;
const FAST_EXIT_MS = 115;
const MAX_WAIT_MS = 5_000;

function prefersReducedMotion() {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function appReady(): Promise<void> {
  const frame = new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  );
  const fonts =
    typeof document !== "undefined" && "fonts" in document
      ? (document as Document & { fonts: FontFaceSet }).fonts.ready.then(() => undefined)
      : Promise.resolve();
  return Promise.all([frame, fonts]).then(() => undefined);
}

/**
 * First-launch sequence: the mark, the name, one line. Keeps the readiness,
 * replay, battery-saver and first-launch semantics.
 */
export function AppLaunchScreen() {
  const hydrated = useHydrated();
  const replayToken = useUiStore((state) => state.launchReplayToken);
  const [visible, setVisible] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [fullSequence, setFullSequence] = useState(false);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (!hydrated) return;

    // The replay token is session-local and starts at zero. Do not guard this
    // effect with a ref: React Strict Mode intentionally mounts effects twice
    // in development, and a ref guard would cancel the only live timer while
    // leaving the launch layer visible forever.
    const manualReplay = replayToken > 0;
    const firstLaunch =
      !manualReplay && !useAppStore.getState().preferences.hasCompletedFirstLaunch;
    const playFullSequence = manualReplay || firstLaunch;
    const preferences = useAppStore.getState().preferences;
    const useReducedSequence =
      typeof window !== "undefined" &&
      shouldUseBatterySaver(
        preferences.graphicsQuality,
        typeof navigator !== "undefined" ? navigator.hardwareConcurrency : undefined,
        prefersReducedMotion(),
      );
    const duration = playFullSequence
      ? useReducedSequence
        ? REDUCED_TIMELINE_MS
        : FULL_TIMELINE_MS
      : FAST_WARMUP_MS;
    const exitDuration = playFullSequence
      ? useReducedSequence
        ? REDUCED_EXIT_MS
        : FULL_EXIT_MS
      : FAST_EXIT_MS;

    setFullSequence(playFullSequence);
    setReduced(useReducedSequence);
    setLeaving(false);
    setVisible(true);

    let done = false;
    let disposed = false;
    let finishTimer: number | undefined;
    let hideTimer: number | undefined;
    let minWaitTimer: number | undefined;
    const started = performance.now();

    const finish = () => {
      if (done || disposed) return;
      done = true;
      setLeaving(true);
      hideTimer = window.setTimeout(() => {
        setVisible(false);
        if (firstLaunch) {
          useAppStore.getState().updatePreferences({ hasCompletedFirstLaunch: true });
        }
      }, exitDuration);
    };

    if (!playFullSequence) {
      finishTimer = window.setTimeout(finish, duration);
    } else {
      const minimumDisplay = new Promise<void>((resolve) => {
        minWaitTimer = window.setTimeout(resolve, duration);
      });
      const cap = window.setTimeout(finish, MAX_WAIT_MS);
      void Promise.all([minimumDisplay, appReady()]).then(() => {
        if (disposed) return;
        window.clearTimeout(cap);
        const elapsed = performance.now() - started;
        finishTimer = window.setTimeout(finish, Math.max(0, duration - elapsed));
      });
      return () => {
        disposed = true;
        window.clearTimeout(cap);
        if (finishTimer !== undefined) window.clearTimeout(finishTimer);
        if (hideTimer !== undefined) window.clearTimeout(hideTimer);
        if (minWaitTimer !== undefined) window.clearTimeout(minWaitTimer);
      };
    }

    return () => {
      disposed = true;
      if (finishTimer !== undefined) window.clearTimeout(finishTimer);
      if (hideTimer !== undefined) window.clearTimeout(hideTimer);
    };
  }, [hydrated, replayToken]);

  if (!visible) return null;

  if (!fullSequence) {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[95] flex items-center justify-center bg-background px-6 select-none"
        style={{
          paddingBottom: "env(safe-area-inset-bottom)",
          opacity: leaving ? 0 : 1,
          transform: leaving ? "scale(1.03)" : "scale(1)",
          transition: `opacity ${FAST_EXIT_MS}ms cubic-bezier(0.22, 1, 0.36, 1), transform ${FAST_EXIT_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`,
        }}
      >
        <div className="ssx-fast-mark flex flex-col items-center">
          <SkillSyncLogo size={48} />
          <div className="mt-4 text-[20px] font-extrabold tracking-[-0.03em]">SkillSync</div>
        </div>
        <style>{`
          @keyframes ssx-fast-mark {
            from { opacity: 0; transform: scale(0.92); filter: blur(4px); }
            to { opacity: 1; transform: scale(1); filter: blur(0); }
          }
          .ssx-fast-mark { animation: ssx-fast-mark 260ms cubic-bezier(0.22, 1, 0.36, 1) both; }
        `}</style>
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[95] overflow-hidden bg-background px-6 text-foreground select-none"
      style={{
        paddingTop: "max(env(safe-area-inset-top), 24px)",
        paddingBottom: "max(env(safe-area-inset-bottom), 24px)",
        opacity: leaving ? 0 : 1,
        transition: `opacity ${reduced ? REDUCED_EXIT_MS : FULL_EXIT_MS}ms ease-out`,
      }}
    >
      <div className="flex h-full flex-col items-center justify-center text-center">
        <div className="ssx-launch-mark">
          <SkillSyncLogo size={132} />
        </div>
        <h1 className="ssx-launch-title mt-9 text-[clamp(2.75rem,9vw,5rem)] font-extrabold leading-none tracking-[-0.05em]">
          SkillSync
        </h1>
        <p className="ssx-launch-copy mt-4 text-[17px] font-medium text-muted-foreground">
          Everything you are working on, in one place.
        </p>
      </div>

      <style>{`
        @keyframes ssx-launch-fade { from { opacity: 0; transform: translateY(7px); } to { opacity: 1; transform: none; } }
        .ssx-launch-mark { animation: ssx-launch-fade 420ms ease-out 220ms both; }
        .ssx-launch-title { animation: ssx-launch-fade 480ms ease-out 470ms both; }
        .ssx-launch-copy { animation: ssx-launch-fade 420ms ease-out 980ms both; }
        @media (prefers-reduced-motion: reduce) {
          .ssx-launch-mark, .ssx-launch-title, .ssx-launch-copy { animation: none; }
        }
      `}</style>
    </div>
  );
}
