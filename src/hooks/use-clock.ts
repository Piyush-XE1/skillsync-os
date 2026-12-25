import { useSyncExternalStore } from "react";
import { todayISO } from "@/lib/date";

/**
 * The current day and hour, shared by every component that shows "today".
 *
 * Android keeps the app alive in the background for days, so a date read once
 * during render goes stale. This re-reads it each half minute and whenever the
 * app comes back to the front, and only re-renders when it really changed.
 */
type Clock = { today: string; hour: number };

const read = (): Clock => {
  const now = new Date();
  return { today: todayISO(now), hour: now.getHours() };
};

let clock = read();
let timer: number | undefined;
const listeners = new Set<() => void>();

function check() {
  const next = read();
  if (next.today === clock.today && next.hour === clock.hour) return;
  clock = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) {
    timer = window.setInterval(check, 30_000);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    window.clearInterval(timer);
    document.removeEventListener("visibilitychange", check);
    window.removeEventListener("focus", check);
  };
}

function snapshot() {
  // With nobody subscribed the cached value may be old; refresh it on read.
  if (listeners.size === 0) check();
  return clock;
}

export function useClock(): Clock {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

/** Today's `YYYY-MM-DD`, still right after midnight. */
export function useToday(): string {
  return useSyncExternalStore(
    subscribe,
    () => snapshot().today,
    () => snapshot().today,
  );
}
