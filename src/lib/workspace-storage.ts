/**
 * The only code that reads or writes the persisted workspace.
 *
 * Rules, in order of importance:
 * 1. Never overwrite data we could not fully read. The untouched original is
 *    copied to a recovery slot first; if there is no room for the copy, saving
 *    is paused so the original stays where it is.
 * 2. Never throw into a store action. A failed save is reported through
 *    `getStorageStatus()`, which the UI shows until saving works again.
 * 3. Never write back what another tab just wrote (see `withoutSaving`).
 */

import type { PersistStorage, StorageValue } from "zustand/middleware";
import { migrateWithReport } from "@/lib/migrations";
import { CURRENT_SCHEMA_VERSION, type AppData } from "@/lib/schema";

/** Why an original was set aside. */
export type RecoveryReason = "corrupt" | "repaired" | "newer";

export type RecoveryCopy = { key: string; reason: RecoveryReason; at: number };

/**
 * - `full`    the browser refused the last save for lack of space
 * - `blocked` storage cannot be used at all
 * - `held`    saving is paused to protect an original we could not copy
 */
export type StorageProblem = "full" | "blocked" | "held";

export type StorageStatus = { problem: StorageProblem | null; recoveries: RecoveryCopy[] };

const RECOVERY_PREFIX = "skillsync:recovery:";
const REASONS: readonly RecoveryReason[] = ["corrupt", "repaired", "newer"];

let status: StorageStatus = { problem: null, recoveries: [] };
const listeners = new Set<() => void>();
/** Exact text this tab last read or wrote; anything else came from another tab. */
let lastRaw: string | null = null;
let muted = false;

function update(patch: Partial<StorageStatus>) {
  status = { ...status, ...patch };
  listeners.forEach((listener) => listener());
}

export function getStorageStatus(): StorageStatus {
  return status;
}

export function subscribeStorageStatus(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** True when the last change reached the disk. */
export function isWorkspaceSaved(): boolean {
  return status.problem === null;
}

function problemOf(error: unknown): StorageProblem {
  const name = (error as { name?: string } | null)?.name ?? "";
  return /quota/i.test(name) ? "full" : "blocked";
}

// ---------------------------------------------------------------------------
// Recovery copies
// ---------------------------------------------------------------------------

function listRecoveries(): RecoveryCopy[] {
  const found: RecoveryCopy[] = [];
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key?.startsWith(RECOVERY_PREFIX)) continue;
      const [reason, at] = key.slice(RECOVERY_PREFIX.length).split(":");
      if (!REASONS.includes(reason as RecoveryReason)) continue;
      found.push({ key, reason: reason as RecoveryReason, at: Number(at) || 0 });
    }
  } catch {
    /* storage blocked — nothing to list */
  }
  return found.sort((a, b) => b.at - a.at);
}

/** Set an unreadable original aside, byte for byte. False when there is no room. */
export function keepOriginal(raw: string, reason: RecoveryReason): boolean {
  const existing = listRecoveries();
  try {
    if (!existing.some((copy) => window.localStorage.getItem(copy.key) === raw)) {
      let at = Date.now();
      while (existing.some((copy) => copy.at === at)) at += 1;
      window.localStorage.setItem(`${RECOVERY_PREFIX}${reason}:${at}`, raw);
    }
  } catch {
    return false;
  }
  update({ recoveries: listRecoveries() });
  return true;
}

export function readRecovery(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Only ever called from an explicit user choice. */
export function discardRecovery(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* storage blocked — the copy simply stays */
  }
  update({ recoveries: listRecoveries() });
}

/** Give up the protected original so saving can continue. User choice only. */
export function releaseHold(): void {
  if (status.problem === "held") update({ problem: null });
}

// ---------------------------------------------------------------------------
// Reading and writing
// ---------------------------------------------------------------------------

function decode(raw: string): { data: AppData | null; reason: RecoveryReason | null } {
  try {
    const stored = JSON.parse(raw) as { state?: { schemaVersion?: unknown } } | null;
    const state = stored?.state;
    if (!state || typeof state !== "object") return { data: null, reason: "corrupt" };
    const { data, lost } = migrateWithReport(state);
    if (typeof state.schemaVersion === "number" && state.schemaVersion > CURRENT_SCHEMA_VERSION) {
      return { data, reason: "newer" };
    }
    return { data, reason: lost.length > 0 ? "repaired" : null };
  } catch {
    return { data: null, reason: "corrupt" };
  }
}

export const workspaceStorage: PersistStorage<AppData> = {
  getItem: (name): StorageValue<AppData> | null => {
    let raw: string | null;
    try {
      raw = window.localStorage.getItem(name);
    } catch {
      update({ problem: "blocked" });
      return null;
    }
    lastRaw = raw;
    update({ problem: null, recoveries: listRecoveries() });
    if (raw === null) return null;

    const { data, reason } = decode(raw);
    if (reason && !keepOriginal(raw, reason)) update({ problem: "held" });
    // Already migrated and validated, so persist has nothing left to do.
    return data ? { state: data, version: CURRENT_SCHEMA_VERSION } : null;
  },
  setItem: (name, value) => {
    if (muted || status.problem === "held") return;
    try {
      const raw = JSON.stringify(value);
      window.localStorage.setItem(name, raw);
      lastRaw = raw;
      if (status.problem) update({ problem: null });
    } catch (error) {
      const problem = problemOf(error);
      if (status.problem !== problem) update({ problem });
    }
  },
  removeItem: (name) => {
    try {
      window.localStorage.removeItem(name);
    } catch {
      /* storage blocked — nothing to remove */
    }
  },
};

/** Apply state that is already on disk without echoing it back. */
export function withoutSaving(run: () => void): void {
  muted = true;
  try {
    run();
  } finally {
    muted = false;
  }
}

/** The workspace another tab saved since we last looked, or null if none did. */
export function readOtherTabChange(name: string): AppData | null {
  if (status.problem === "held") return null;
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(name);
  } catch {
    return null;
  }
  if (raw === null || raw === lastRaw) return null;
  const { data, reason } = decode(raw);
  if (!data || reason) return null;
  lastRaw = raw;
  return data;
}

/** The held original, for download while saving is paused. */
export function readStoredText(name: string): string | null {
  return readRecovery(name);
}
