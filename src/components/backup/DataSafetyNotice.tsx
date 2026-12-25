/**
 * Tells the user when their data needs attention: a save that did not reach the
 * disk, or an original that was set aside because parts of it were unreadable.
 */

import { useEffect, useState, useSyncExternalStore } from "react";
import { Link } from "@tanstack/react-router";
import { TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/primitives";
import { saveBackupFile } from "@/lib/platform-files";
import {
  discardRecovery,
  getStorageStatus,
  readRecovery,
  readStoredText,
  releaseHold,
  subscribeStorageStatus,
  type RecoveryReason,
  type StorageProblem,
  type StorageStatus,
} from "@/lib/workspace-storage";
import { STORAGE_KEY, useAppStore } from "@/store/useAppStore";

const EMPTY: StorageStatus = { problem: null, recoveries: [] };

export function useStorageStatus(): StorageStatus {
  return useSyncExternalStore(subscribeStorageStatus, getStorageStatus, () => EMPTY);
}

const PROBLEM_COPY: Record<StorageProblem, { title: string; body: string }> = {
  full: {
    title: "Your latest changes are not saved",
    body: "This browser's storage is full. Export a copy now, then remove something large, such as a profile photo or old notes.",
  },
  blocked: {
    title: "Your changes are not being saved",
    body: "This browser is blocking storage for SkillSync. Export a copy before you close this page.",
  },
  held: {
    title: "Saving is paused",
    body: "Part of your saved data could not be read, and there is no room to copy it. Download the original before you start saving again, because that replaces it.",
  },
};

const RECOVERY_COPY: Record<RecoveryReason, { title: string; body: string }> = {
  corrupt: {
    title: "Your saved data could not be read",
    body: "SkillSync opened a fresh workspace and kept the original untouched. You can restore a backup, or download the original.",
  },
  repaired: {
    title: "Some saved items were damaged",
    body: "Everything readable was kept. The original, including the damaged items, is stored separately.",
  },
  newer: {
    title: "This data came from a newer SkillSync",
    body: "Some of it may not show here. The original is stored separately. Update the app to use all of it.",
  },
};

async function download(name: string, text: string | null) {
  if (text === null) {
    toast.error("That copy could not be read.");
    return;
  }
  const stamp = new Date().toISOString().slice(0, 16).replace(/[T:]/g, "-");
  const result = await saveBackupFile({ filename: `SkillSync-${name}-${stamp}.json`, text });
  if (result.status === "saved" || result.status === "fallback-download") toast.success("Saved");
  else if (result.status !== "cancelled") toast.error(result.message || "It could not be saved.");
}

export function DataSafetyNotice() {
  const { problem, recoveries } = useStorageStatus();
  const [hidden, setHidden] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  const recovery = recoveries[0];
  const current = problem ?? recovery?.key ?? null;
  useEffect(() => setConfirming(false), [current]);

  if (!current || hidden === current) return null;
  const copy = problem ? PROBLEM_COPY[problem] : RECOVERY_COPY[recovery!.reason];

  const giveUpOriginal = () => {
    if (!confirming) {
      setConfirming(true);
      return;
    }
    if (problem === "held") {
      releaseHold();
      useAppStore.setState({}); // writes the current workspace
    } else if (recovery) {
      discardRecovery(recovery.key);
    }
  };

  return (
    <div
      role="alert"
      className="fixed inset-x-0 top-0 z-[90] flex justify-center px-3 pt-[max(env(safe-area-inset-top),8px)]"
    >
      <div className="w-full max-w-lg rounded-xl border border-transparent bg-surface-2 bg-surface p-4 shadow-[var(--shadow-float)]">
        <div className="flex items-start gap-3">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-[var(--warning)]" />
          <div className="min-w-0 flex-1">
            <p className="text-[13.5px] font-medium text-foreground">{copy.title}</p>
            <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{copy.body}</p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {problem === "full" || problem === "blocked" ? (
            <Button
              size="sm"
              className="h-11"
              onClick={() => void download("Export", useAppStore.getState().exportJSON())}
            >
              Export a copy
            </Button>
          ) : (
            <>
              <Button
                size="sm"
                className="h-11"
                onClick={() =>
                  void download(
                    "Original",
                    problem === "held" ? readStoredText(STORAGE_KEY) : readRecovery(recovery!.key),
                  )
                }
              >
                Download original
              </Button>
              {!problem && recovery?.reason === "corrupt" && (
                <Link
                  to="/profile/backup"
                  onClick={() => setHidden(current)}
                  className="focus-ring inline-flex h-11 items-center rounded-lg border border-transparent bg-surface-2 px-3 text-[13px] font-medium text-foreground"
                >
                  Open backups
                </Link>
              )}
              <Button variant="ghost" size="sm" className="h-11" onClick={giveUpOriginal}>
                {confirming
                  ? "Tap again to delete the original"
                  : problem === "held"
                    ? "Start saving again"
                    : "Delete original"}
              </Button>
            </>
          )}
          <Button variant="ghost" size="sm" className="h-11" onClick={() => setHidden(current)}>
            Not now
          </Button>
        </div>
      </div>
    </div>
  );
}
