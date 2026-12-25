// @vitest-environment jsdom
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { createInitialData } from "@/lib/seed";
import { CURRENT_SCHEMA_VERSION } from "@/lib/schema";
import { migrateWithReport } from "@/lib/migrations";

const KEY = "skillsync:data:v1";
const RECOVERY = "skillsync:recovery:";

const note = (id: string, title: unknown = id) => ({
  id,
  title,
  body: "body",
  tags: [],
  createdAt: 1,
  updatedAt: 1,
});

/** A fresh copy of the modules: what a new tab or a reload gets. */
async function openTab() {
  vi.resetModules();
  const { useAppStore } = await import("@/store/useAppStore");
  const storage = await import("@/lib/workspace-storage");
  return { store: useAppStore, storage };
}

function persist(state: unknown, version = CURRENT_SCHEMA_VERSION) {
  const raw = JSON.stringify({ state, version });
  localStorage.setItem(KEY, raw);
  return raw;
}

const recoveries = () => Object.keys(localStorage).filter((key) => key.startsWith(RECOVERY));

function failWrites(match: (key: string) => boolean) {
  const real = Storage.prototype.setItem;
  return vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (
    this: Storage,
    key: string,
    value: string,
  ) {
    if (match(key)) throw new DOMException("full", "QuotaExceededError");
    real.call(this, key, value);
  });
}

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe("salvage", () => {
  it("drops only the damaged record", () => {
    const { data, lost } = migrateWithReport({
      ...createInitialData(),
      notes: [note("a"), note("b", 123), null, note("c")],
    });
    expect(data.notes.map((n) => n.id)).toEqual(["a", "c"]);
    expect(lost).toHaveLength(2);
  });

  it("keeps the rest of a nested structure and of an object module", () => {
    const seed = createInitialData();
    const topic = (id: string, title: unknown) => ({ id, title, createdAt: 1 });
    const { data } = migrateWithReport({
      ...seed,
      roadmaps: [
        {
          id: "r",
          title: "R",
          createdAt: 1,
          phases: [
            { id: "p", title: "P", createdAt: 1, topics: [topic("ok", "T"), topic("x", 5)] },
          ],
        },
      ],
      expenses: {
        monthlyBudget: 500,
        customTags: [],
        transactions: [
          { id: "t1", title: "Tea", amount: 10, type: "debit", at: 1 },
          { id: "t2", title: "Bad", amount: "ten", type: "debit", at: 1 },
          null,
        ],
      },
    });
    expect(data.roadmaps[0].phases[0].topics.map((t) => t.id)).toEqual(["ok"]);
    expect(data.expenses.transactions.map((t) => t.id)).toEqual(["t1"]);
    expect(data.expenses.monthlyBudget).toBe(500);
  });

  it("reports nothing for a healthy workspace", () => {
    expect(migrateWithReport(createInitialData()).lost).toEqual([]);
  });

  it("does not mistake retired settings for damage", () => {
    const seed = createInitialData();
    const { lost } = migrateWithReport({
      ...seed,
      preferences: { ...seed.preferences, background: "nebula", moduleOrder: ["attendance"] },
    });
    expect(lost).toEqual([]);
  });
});

describe("loading damaged data", () => {
  it("opens and keeps an unreadable original through later edits", async () => {
    localStorage.setItem(KEY, "{bad");
    const { store, storage } = await openTab();
    expect(store.getState()._hydrated).toBe(true);
    store.getState().addGoal({ title: "x" });

    const [copy] = storage.getStorageStatus().recoveries;
    expect(copy.reason).toBe("corrupt");
    expect(storage.readRecovery(copy.key)).toBe("{bad");
  });

  it("validates data of the current version and keeps the original", async () => {
    const raw = persist({ ...createInitialData(), notes: [note("a"), note("b", 1)] });
    const { store, storage } = await openTab();
    expect(store.getState().notes.map((n) => n.id)).toEqual(["a"]);
    expect(storage.readRecovery(storage.getStorageStatus().recoveries[0].key)).toBe(raw);
  });

  it("does not set anything aside for healthy data", async () => {
    persist({ ...createInitialData(), notes: [note("a")] });
    await openTab();
    await openTab();
    expect(recoveries()).toEqual([]);
  });

  it("pauses saving when the original cannot be copied, until the user decides", async () => {
    localStorage.setItem(KEY, "{bad");
    failWrites((key) => key.startsWith(RECOVERY));
    const { store, storage } = await openTab();
    store.getState().addGoal({ title: "x" });
    expect(storage.getStorageStatus().problem).toBe("held");
    expect(localStorage.getItem(KEY)).toBe("{bad");
    expect(store.getState().importJSON(JSON.stringify(createInitialData())).ok).toBe(false);

    storage.releaseHold();
    store.setState({});
    expect(localStorage.getItem(KEY)).toContain('"state"');
  });
});

describe("saving", () => {
  it("reports a full disk without throwing, and recovers", async () => {
    const { store, storage } = await openTab();
    const spy = failWrites((key) => key === KEY);
    expect(() => store.getState().addNote({ title: "kept in memory" })).not.toThrow();
    expect(storage.getStorageStatus().problem).toBe("full");

    spy.mockRestore();
    store.getState().addNote({ title: "next" });
    expect(storage.getStorageStatus().problem).toBeNull();
    expect(localStorage.getItem(KEY)).toContain("kept in memory");
  });

  it("does not pretend an import worked when it could not be saved", async () => {
    const { store } = await openTab();
    store.getState().addNote({ title: "mine" });
    failWrites((key) => key === KEY);
    expect(store.getState().importJSON(JSON.stringify(createInitialData())).ok).toBe(false);
    expect(store.getState().notes.map((n) => n.title)).toContain("mine");
  });
});

describe("two tabs", () => {
  it("keeps changes from both, without writing back", async () => {
    const a = await openTab();
    a.store.getState().addNote({ title: "start" });
    const b = await openTab();

    a.store.getState().addNote({ title: "FROM_A" });
    const saved = localStorage.getItem(KEY);
    // jsdom has one window, so deliver the event the other tab would receive.
    window.dispatchEvent(new StorageEvent("storage", { key: KEY }));
    expect(localStorage.getItem(KEY)).toBe(saved);

    b.store.getState().addNote({ title: "FROM_B" });
    expect(localStorage.getItem(KEY)).toContain("FROM_A");
    expect(localStorage.getItem(KEY)).toContain("FROM_B");
  });
});

describe("demo mode", () => {
  it("does not start when the real workspace cannot be stashed", async () => {
    const { store } = await openTab();
    store.getState().addNote({ title: "REAL" });
    failWrites((key) => key.includes("demo"));
    expect(store.getState().loadDemoWorkspace()).toBe(false);
    expect(store.getState().demoMode).toBe(false);
    expect(localStorage.getItem(KEY)).toContain("REAL");
  });

  it("survives loading the demo twice", async () => {
    const { store } = await openTab();
    store.getState().addNote({ title: "REAL" });
    expect(store.getState().loadDemoWorkspace()).toBe(true);
    expect(store.getState().loadDemoWorkspace()).toBe(true);
    expect(store.getState().exitDemoWorkspace()).toBe(true);
    expect(localStorage.getItem(KEY)).toContain("REAL");
    expect(localStorage.getItem("skillsync:demo:snapshot")).toBeNull();
  });

  it("keeps the snapshot if the workspace cannot be written back", async () => {
    const { store } = await openTab();
    store.getState().addNote({ title: "REAL" });
    store.getState().loadDemoWorkspace();
    failWrites((key) => key === KEY);
    store.getState().exitDemoWorkspace();
    expect(localStorage.getItem("skillsync:demo:snapshot")).toContain("REAL");
  });
});
