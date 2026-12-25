import type { z } from "zod";
import {
  CURRENT_SCHEMA_VERSION,
  AppDataSchema,
  MODULE_KEYS,
  type AppData,
  type Person,
} from "./schema";
import { createInitialData } from "./seed";
import { todayISO } from "./date";
import { createDefaultNotifications } from "./notifications/types";
import { defaultAccentFor } from "./accent";
import { DEFAULT_SOUND_VOLUME, clampVolume } from "./sound";
import { defaultWidgetLayout, moveWidget, normalizeWidgetLayout } from "./widgets";
import { mergeTags } from "./tags";
import { normalizePersonRecord } from "./people";
import { salvage } from "./salvage";

/**
 * Loose shape of persisted data while it is being migrated. It can come from
 * any historical schema version (or a hand-edited backup file), so strict
 * typing here would only add casts without adding safety; the final
 * `AppDataSchema` parse is what guarantees the result.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type LegacyData = Record<string, any>;

/**
 * v1 → v2: adds habit.startDate, attendance module, expenses module,
 * preferences.modules flags.
 */
const migrators: Record<number, (data: LegacyData) => LegacyData> = {
  1: (data) => {
    const habits = Array.isArray(data.habits)
      ? data.habits.map((h: unknown) => {
          const habit = h as LegacyData;
          if (habit && typeof habit === "object" && habit.startDate === undefined) {
            const createdAt = typeof habit.createdAt === "number" ? habit.createdAt : Date.now();
            return { ...habit, startDate: todayISO(new Date(createdAt)) };
          }
          return habit;
        })
      : [];
    const preferences = {
      notifications: true,
      developerMode: false,
      modules: { attendance: false, expenses: false },
      ...(data.preferences ?? {}),
    };
    if (!preferences.modules) preferences.modules = { attendance: false, expenses: false };
    return {
      ...data,
      habits,
      preferences,
      attendance: data.attendance ?? { subjects: [] },
      expenses: data.expenses ?? { transactions: [] },
    };
  },
  3: (data) => ({
    ...data,
    notifications: data.notifications ?? createDefaultNotifications(),
  }),
  2: (data) => ({
    ...data,
    preferences: {
      ...(data.preferences ?? {}),
      background: (data.preferences ?? {}).background ?? "aurora",
    },
  }),
  /**
   * v4 -> v5: the separate Theme preference is gone. Background is now the
   * single source of truth for appearance, so anyone who had chosen the light
   * theme keeps a light app via the new "light" background.
   */
  4: (data) => {
    const prefs = { ...(data.preferences ?? {}) };
    if (prefs.theme === "light") prefs.background = "light";
    delete prefs.theme;
    return { ...data, preferences: prefs };
  },
  /**
   * v5 -> v6: the "Minimal Gradient" and "Atmospheric" backgrounds were
   * retired. Users on either one are moved to "aurora" — the closest safe
   * fallback that preserves their dark appearance (both removed options were
   * dark). At the same time the new premium "Atelier" background becomes
   * available to everyone.
   */
  5: (data) => {
    const prefs = { ...(data.preferences ?? {}) };
    if (prefs.background === "gradient" || prefs.background === "atmospheric") {
      prefs.background = "aurora";
    }
    return { ...data, preferences: prefs };
  },
  /**
   * v6 -> v7: the Focus, CGPA and Resume modules join the workspace, and the
   * stats model gains lifetime XP, join date and achievement history. Old
   * workspaces keep all of their data; the new domains start empty with
   * sensible defaults.
   */
  6: (data) => {
    const legacyStats = (data.stats ?? {}) as LegacyData;
    const stats = {
      xp: typeof legacyStats.xp === "number" ? legacyStats.xp : 0,
      level: typeof legacyStats.level === "number" ? legacyStats.level : 1,
      streak: typeof legacyStats.streak === "number" ? legacyStats.streak : 0,
      lastActive: typeof legacyStats.lastActive === "string" ? legacyStats.lastActive : "",
      totalXp: typeof legacyStats.totalXp === "number" ? legacyStats.totalXp : 0,
      joinedAt: typeof legacyStats.joinedAt === "number" ? legacyStats.joinedAt : Date.now(),
      achievements: Array.isArray(legacyStats.achievements) ? legacyStats.achievements : [],
    };
    const modules = {
      attendance: false,
      expenses: false,
      focus: true,
      cgpa: true,
      ...(((data.preferences ?? {}) as LegacyData).modules ?? {}),
    };
    return {
      ...data,
      stats,
      preferences: { ...(data.preferences ?? {}), modules },
    };
  },
  /**
   * v7 -> v8: the Coding (DSA prep) and Career (placement tracker) modules join
   * the workspace. Existing data is untouched; the new domains start empty and
   * are enabled by default for new workspaces while old workspaces keep their
   * module preferences (both default on for existing installs too, so the
   * modules are discoverable after the upgrade).
   */
  7: (data) => {
    const prefs = (data.preferences ?? {}) as LegacyData;
    const modules = {
      ...(prefs.modules ?? {}),
      coding: typeof (prefs.modules ?? {}).coding === "boolean" ? prefs.modules.coding : true,
      career: typeof (prefs.modules ?? {}).career === "boolean" ? prefs.modules.career : true,
    };
    return {
      ...data,
      preferences: { ...prefs, modules },
      coding: data.coding ?? { problems: [], rating: 0, maxRating: 0, ratingHistory: [] },
      career: data.career ?? { applications: [] },
    };
  },
  /**
   * v8 -> v9: the Theme Studio ships. A custom accent colour is stored per
   * workspace; anyone who hasn't picked one gets the default that matches
   * their current background, so the new setting is invisible for existing
   * users until they open the picker.
   */
  8: (data) => {
    const prefs = (data.preferences ?? {}) as LegacyData;
    const accent =
      typeof prefs.accent === "string" && prefs.accent.trim().length > 0
        ? prefs.accent
        : defaultAccentFor(prefs.background);
    return { ...data, preferences: { ...prefs, accent } };
  },
  /**
   * v9 -> v10: the dashboard becomes a widget grid and the OS grows a sound
   * design. Existing workspaces get the shipped layout (every widget in its
   * default place) plus sound on at the default volume — nothing they already
   * had moves or disappears.
   */
  9: (data) => {
    const prefs = (data.preferences ?? {}) as LegacyData;
    const sound = typeof prefs.sound === "boolean" ? prefs.sound : true;
    const soundVolume =
      typeof prefs.soundVolume === "number" ? clampVolume(prefs.soundVolume) : DEFAULT_SOUND_VOLUME;
    return {
      ...data,
      preferences: { ...prefs, sound, soundVolume },
      widgets: Array.isArray(data.widgets) ? data.widgets : defaultWidgetLayout(),
    };
  },
  /**
   * v10 -> v11: the reward system retires. XP, levels, badges and the daily
   * streak counter are gone for good and replaced by plain, highly visible
   * Goals. This migration drops the retired `stats` block, clears the retired
   * "achievements" notification category (its setting, history and queued
   * entries), and lifts the new Goals panel to the top of the dashboard so the
   * aims are the first thing the user sees.
   *
   * Goals themselves are never invented here: a migrated workspace starts with
   * an empty list and adds its own aims (see `migrate` below).
   */
  10: (data) => {
    const next: LegacyData = { ...data };
    delete next.stats;

    // Notification history from the retired category must go, or the strict
    // category enum would reject the workspace on the next parse.
    const n = (next.notifications ?? {}) as LegacyData;
    const settings = { ...((n.settings ?? {}) as LegacyData) };
    if (settings.categories && typeof settings.categories === "object") {
      const categories = { ...(settings.categories as LegacyData) };
      delete categories.achievements;
      settings.categories = categories;
    }
    const dropRetired = (list: unknown) =>
      Array.isArray(list)
        ? list.filter((entry) => (entry as LegacyData)?.category !== "achievements")
        : [];
    next.notifications = {
      ...n,
      settings,
      items: dropRetired(n.items),
      scheduled: dropRetired(n.scheduled),
    };

    // Aims first: the Goals panel takes the top slot of the widget grid.
    next.widgets = moveWidget(normalizeWidgetLayout(next.widgets), "goals", 0);
    return next;
  },
  /**
   * v11 -> v12: the Resume builder is removed. Its whole record block and the
   * `resume` module flag are dropped — a migrated workspace simply no longer
   * has the module, and the rest of the data is untouched.
   */
  11: (data) => {
    const next: LegacyData = { ...data };
    delete next.resume;
    const prefs = { ...((next.preferences ?? {}) as LegacyData) };
    const modules = { ...((prefs.modules ?? {}) as LegacyData) };
    delete modules.resume;
    next.preferences = { ...prefs, modules };
    return next;
  },
  /**
   * v12 -> v13: adds the first-run launch/onboarding flags, modular focus
   * switches, graphics quality, and an optional monthly expense budget. Existing
   * installs have already completed their first launch, so they skip the new
   * onboarding flow; all previously visible core workspaces stay enabled. No
   * user records are removed or rewritten.
   */
  12: (data) => {
    const prefs = (data.preferences ?? {}) as LegacyData;
    const modules = {
      attendance: false,
      expenses: false,
      focus: true,
      cgpa: true,
      coding: true,
      career: true,
      habits: true,
      notes: true,
      roadmaps: true,
      projects: true,
      planner: true,
      ...(prefs.modules ?? {}),
    };
    const expenses = (data.expenses ?? {}) as LegacyData;
    return {
      ...data,
      preferences: {
        ...prefs,
        modules,
        hasCompletedFirstLaunch: true,
        onboardingCompleted: true,
        graphicsQuality: prefs.graphicsQuality ?? "automatic",
      },
      expenses: {
        ...expenses,
        monthlyBudget:
          typeof expenses.monthlyBudget === "number" && expenses.monthlyBudget >= 0
            ? expenses.monthlyBudget
            : 0,
      },
    };
  },
  /**
   * v13 -> v14: Attendance is retired. Old class logs and scheduled reminders
   * are discarded before the schema parse, and its module flag is removed. All
   * remaining user records and preferences pass through unchanged.
   */
  13: (data) => {
    const prefs = { ...((data.preferences ?? {}) as LegacyData) };
    const modules = { ...((prefs.modules ?? {}) as LegacyData) };
    delete modules.attendance;
    prefs.modules = modules;

    const next: LegacyData = { ...data, preferences: prefs };
    delete next.attendance;

    const notifications = next.notifications as LegacyData | undefined;
    if (notifications && typeof notifications === "object") {
      if (Array.isArray(notifications.items)) {
        notifications.items = notifications.items.filter(
          (item: LegacyData) => item?.category !== "attendance",
        );
      }
      if (Array.isArray(notifications.scheduled)) {
        notifications.scheduled = notifications.scheduled.filter(
          (item: LegacyData) => item?.category !== "attendance",
        );
      }
      const settings = notifications.settings as LegacyData | undefined;
      const categories = settings?.categories as LegacyData | undefined;
      if (categories) delete categories.attendance;
    }
    return next;
  },
  /**
   * v14 -> v15: habit check-ins gain an explicit kind so an emergency freeze
   * can protect one missed day while remaining distinguishable in exports.
   */
  14: (data) => ({
    ...data,
    habitLogs: Array.isArray(data.habitLogs)
      ? data.habitLogs.map((entry: LegacyData) => ({
          ...entry,
          kind: entry?.kind === "freeze" ? "freeze" : "check-in",
          ...(entry?.kind === "freeze" && typeof entry.freezeUsedAt !== "string"
            ? { freezeUsedAt: entry.date }
            : {}),
        }))
      : [],
  }),
  /**
   * v15 -> v16: introduces the local-only personal monograph and universal
   * stopwatches. Every collection starts empty and every optional datum starts
   * unset; no identity, quotation, birth date, or timer is invented. Legacy
   * appearance values remain as inert backup metadata so the migration does
   * not overwrite settings; rendering itself is unconditionally Monograph Noir.
   */
  15: (data) => ({
    ...data,
    archetypeTraits: Array.isArray(data.archetypeTraits) ? data.archetypeTraits : [],
    customQuotes: Array.isArray(data.customQuotes) ? data.customQuotes : [],
    quoteFilterPreference: ["stoic", "custom", "mixed"].includes(data.quoteFilterPreference)
      ? data.quoteFilterPreference
      : "stoic",
    selectedCustomQuoteId:
      typeof data.selectedCustomQuoteId === "string" ? data.selectedCustomQuoteId : null,
    antiSelfEntries: Array.isArray(data.antiSelfEntries) ? data.antiSelfEntries : [],
    birthDate: /^\d{4}-\d{2}-\d{2}$/.test(data.birthDate ?? "") ? data.birthDate : null,
    ageDisplayUnit: data.ageDisplayUnit === "days" ? "days" : "weeks",
    stopwatches: Array.isArray(data.stopwatches) ? data.stopwatches : [],
    stopwatchEnabled: data.stopwatchEnabled === true,
  }),
  /**
   * v16 -> v17: Notes become notebooks with an archive. This is additive:
   * every existing id, title, body, tag, link and timestamp is retained.
   */
  16: (data) => ({
    ...data,
    notes: Array.isArray(data.notes)
      ? data.notes.map((note: LegacyData) => ({
          ...note,
          notebook:
            typeof note?.notebook === "string" && note.notebook.trim()
              ? note.notebook.trim()
              : "General",
          archived: note?.archived === true,
        }))
      : [],
  }),
  /**
   * v17 -> v18: custom expense tags become reusable. The palette is seeded
   * from tags already attached to existing transactions, so nothing the user
   * typed disappears and no tag is invented for an empty workspace.
   */
  17: (data) => {
    const expenses = (data.expenses ?? {}) as LegacyData;
    const transactions = Array.isArray(expenses.transactions) ? expenses.transactions : [];
    return {
      ...data,
      expenses: {
        ...expenses,
        customTags: mergeTags(
          Array.isArray(expenses.customTags) ? expenses.customTags : [],
          ...transactions.map((tx: LegacyData) =>
            Array.isArray(tx?.tags) ? (tx.tags as string[]) : [],
          ),
        ),
      },
    };
  },
  /**
   * v18 -> v19: the private People I Met journal joins the workspace. Every
   * collection starts empty; blank legacy strings are normalised away rather
   * than stored as empty sections.
   */
  18: (data) => ({
    ...data,
    people: Array.isArray(data.people)
      ? data.people
          .map((person: unknown) => normalizePersonRecord(person))
          .filter((person: unknown) => person !== null)
      : [],
  }),
};

/** Top-level lists of records; the migrators assume every entry is an object. */
const RECORD_LISTS = [
  "roadmaps",
  "notes",
  "projects",
  "people",
  "planner",
  "habits",
  "habitLogs",
  "goals",
  "archetypeTraits",
  "customQuotes",
  "antiSelfEntries",
  "stopwatches",
] as const satisfies readonly (keyof AppData)[];

/** Remove entries that are not records at all, noting each one. */
function onlyRecords(list: unknown[], path: string, lost: string[]): unknown[] {
  return list.filter((entry, index) => {
    if (entry && typeof entry === "object") return true;
    lost.push(`${path}[${index}]`);
    return false;
  });
}

export function migrate(input: unknown): AppData {
  return migrateWithReport(input).data;
}

/**
 * Migrate and validate. `lost` lists every stored value that could not be kept,
 * so callers can preserve the original instead of dropping data silently.
 */
export function migrateWithReport(input: unknown): { data: AppData; lost: string[] } {
  const seed = createInitialData();
  const lost: string[] = [];
  if (!input || typeof input !== "object") return { data: seed, lost };

  let data: LegacyData = { ...seed, ...(input as LegacyData) };
  for (const key of RECORD_LISTS) {
    if (Array.isArray(data[key])) data[key] = onlyRecords(data[key], key, lost);
    else if (data[key] !== undefined && data[key] !== null) {
      lost.push(key);
      data[key] = seed[key];
    }
  }
  const storedTransactions = data.expenses?.transactions;
  if (storedTransactions !== undefined && storedTransactions !== null) {
    const path = "expenses.transactions";
    if (!Array.isArray(storedTransactions)) lost.push(path);
    data.expenses = {
      ...data.expenses,
      transactions: Array.isArray(storedTransactions)
        ? onlyRecords(storedTransactions, path, lost)
        : [],
    };
  }
  const from = typeof data.schemaVersion === "number" ? data.schemaVersion : 0;

  for (let v = from; v < CURRENT_SCHEMA_VERSION; v++) {
    const fn = migrators[v];
    if (fn) data = fn(data);
  }
  data.schemaVersion = CURRENT_SCHEMA_VERSION;

  // Defensive: guarantee shape even if older persisted state slipped through.
  data.preferences = {
    notifications: true,
    developerMode: false,
    background: "atelier",
    accent: "#C29F62",
    ...(data.preferences ?? {}),
    modules: {
      expenses: false,
      focus: true,
      cgpa: true,
      coding: true,
      career: true,
      habits: true,
      notes: true,
      roadmaps: true,
      projects: true,
      planner: true,
      ...((data.preferences ?? {}).modules ?? {}),
    },
  };
  // Appearance is fixed in the renderer, not by rewriting a person's stored
  // preference history. The deprecated fields remain inert for lossless backup
  // compatibility; only the long-retired `theme` key is removed as before.
  {
    const prefs = data.preferences as LegacyData;
    delete prefs.theme;
    // A retired background is old, not damaged: reset the inert appearance pair
    // quietly instead of reporting it as lost data.
    if (!["aurora", "light", "atelier"].includes(prefs.background)) {
      prefs.background = "atelier";
      prefs.accent = "#C29F62";
    }
    if (Array.isArray(prefs.moduleOrder)) {
      prefs.moduleOrder = prefs.moduleOrder.filter((key: unknown) =>
        (MODULE_KEYS as readonly unknown[]).includes(key),
      );
    }
    // Sound design: always a boolean + a clamped 0..1 volume.
    if (typeof prefs.sound !== "boolean") prefs.sound = true;
    prefs.soundVolume =
      typeof prefs.soundVolume === "number" ? clampVolume(prefs.soundVolume) : DEFAULT_SOUND_VOLUME;
    if (typeof prefs.hasCompletedFirstLaunch !== "boolean") prefs.hasCompletedFirstLaunch = false;
    if (typeof prefs.onboardingCompleted !== "boolean") prefs.onboardingCompleted = false;
    if (!["automatic", "high-fidelity", "battery-saver"].includes(prefs.graphicsQuality)) {
      prefs.graphicsQuality = "automatic";
    }
    if (!["light", "dark", "system"].includes(prefs.appearance)) prefs.appearance = "light";
  }

  // Widget layout: repair whatever was persisted (unknown ids, duplicates,
  // impossible sizes) and append widgets this workspace has never seen.
  data.widgets = normalizeWidgetLayout(data.widgets);

  // Goals arrived in v11. `migrate` merges the seed in first, so an older
  // workspace would otherwise silently inherit the starter aims: only a
  // workspace that really carries a goals array of its own keeps it.
  if (!Array.isArray((input as LegacyData).goals)) data.goals = [];

  // Notebook organization is additive and idempotent. Current-version imports
  // can still be hand-edited or partially written, so repair only missing or
  // empty organization fields while leaving all note content and ids intact.
  data.notes = (Array.isArray(data.notes) ? data.notes : []).map((note: LegacyData) => ({
    ...note,
    notebook:
      typeof note?.notebook === "string" && note.notebook.trim() ? note.notebook.trim() : "General",
    archived: note?.archived === true,
  }));

  data.expenses = data.expenses ?? { transactions: [], monthlyBudget: 0 };
  data.expenses.monthlyBudget =
    typeof data.expenses.monthlyBudget === "number" &&
    Number.isFinite(data.expenses.monthlyBudget) &&
    data.expenses.monthlyBudget >= 0
      ? data.expenses.monthlyBudget
      : 0;
  // Expense Manager V2: description / tags / position / updatedAt
  data.expenses.transactions = (data.expenses.transactions ?? []).map(
    (t: LegacyData, i: number) => ({
      ...t,
      description: t.description ?? "",
      tags: mergeTags(Array.isArray(t.tags) ? t.tags : []),
      position: typeof t.position === "number" ? t.position : i,
      updatedAt: typeof t.updatedAt === "number" ? t.updatedAt : (t.at ?? 0),
    }),
  );
  // Reusable tag palette: explicit palette + every tag still on a transaction,
  // deduplicated case-insensitively. Hand-edited imports get the same repair.
  data.expenses.customTags = mergeTags(
    Array.isArray(data.expenses.customTags) ? data.expenses.customTags : [],
    ...data.expenses.transactions.map((tx: LegacyData) => tx.tags as string[]),
  );
  data.people = (Array.isArray(data.people) ? data.people : [])
    .map((person: unknown, index: number) => {
      const normalized = normalizePersonRecord(person);
      if (!normalized) lost.push(`people[${index}]`);
      return normalized;
    })
    .filter((person: Person | null) => person !== null);
  // Planner V2: every task gets an explicit priority.
  data.planner = (data.planner ?? []).map((t: LegacyData) => ({
    ...t,
    priority: ["low", "medium", "high"].includes(t.priority) ? t.priority : "medium",
    doneAt: typeof t.doneAt === "number" ? t.doneAt : null,
  }));
  // Focus and CGPA joined the schema in v7; absent keys get their defaults
  // from the schema parse below.
  {
    const defaults = createDefaultNotifications();
    const n = data.notifications ?? {};
    data.notifications = {
      settings: {
        ...defaults.settings,
        ...(n.settings ?? {}),
        categories: {
          ...defaults.settings.categories,
          ...((n.settings ?? {}).categories ?? {}),
        },
        quietHours: {
          ...defaults.settings.quietHours,
          ...((n.settings ?? {}).quietHours ?? {}),
        },
        weeklySummary: {
          ...defaults.settings.weeklySummary,
          ...((n.settings ?? {}).weeklySummary ?? {}),
        },
      },
      items: Array.isArray(n.items) ? n.items : [],
      scheduled: Array.isArray(n.scheduled) ? n.scheduled : [],
    };
  }

  const parsed = AppDataSchema.safeParse(data);
  if (parsed.success) return { data: parsed.data, lost };

  // Corrupted or partially-incompatible data (e.g. one module written by an
  // old broken build): keep every valid record and drop only the broken ones.
  // A field that is unusable as a whole reverts to its seed value. Never return
  // an invalid shape — callers would otherwise adopt it and crash at runtime.
  const salvaged: LegacyData = { ...seed };
  for (const [key, fieldSchema] of Object.entries(AppDataSchema.shape)) {
    if (data[key] === undefined) continue;
    const field = salvage(fieldSchema as z.ZodTypeAny, data[key], key, lost);
    if (field.ok) salvaged[key] = field.value;
    else lost.push(key);
  }
  salvaged.schemaVersion = CURRENT_SCHEMA_VERSION;
  const finalParse = AppDataSchema.safeParse(salvaged);
  if (finalParse.success) return { data: finalParse.data, lost };
  lost.push("workspace");
  return { data: seed, lost };
}
