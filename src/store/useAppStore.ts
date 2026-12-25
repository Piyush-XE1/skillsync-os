import { create } from "zustand";
import { persist, type PersistStorage } from "zustand/middleware";
import type {
  AppData,
  Roadmap,
  Phase,
  Topic,
  Subtopic,
  ChecklistItem,
  Note,
  Project,
  ProjectTask,
  PlannerTask,
  Habit,
  Preferences,
  Profile,
  Transaction,
  Person,
  Goal,
  ArchetypeTrait,
  ArchetypeSubTenet,
  AntiSelfEntry,
  CustomQuote,
  QuoteFilterPreference,
  Stopwatch,
  FocusSession,
  FocusSettings,
  CgpaSemester,
  CgpaSubject,
  CodingProblem,
  RatingPoint,
  JobApplication,
  InterviewRound,
  WidgetPlacement,
  ModuleKey,
} from "@/lib/schema";
import { AppDataSchema, CURRENT_SCHEMA_VERSION } from "@/lib/schema";
import { createInitialData } from "@/lib/seed";
import {
  clearDemoSnapshot,
  createDemoData,
  readDemoSnapshot,
  readDemoSnapshotText,
  saveDemoSnapshot,
} from "@/lib/demo";
import { migrate } from "@/lib/migrations";
import {
  getStorageStatus,
  isWorkspaceSaved,
  keepOriginal,
  readOtherTabChange,
  withoutSaving,
  workspaceStorage,
} from "@/lib/workspace-storage";
import { setLastBackupMeta } from "@/lib/backup/advanced-backup";
import { newId } from "@/lib/id";
import { todayISO } from "@/lib/date";
import { emergencyFreezeCandidate } from "@/lib/habit-streaks";
import { errorMessage } from "@/lib/utils";
import { topicPct } from "@/lib/progress";
import { applyOrder } from "@/lib/drag-sort";
import { cleanGoalText, createGoal, GOAL_NOTE_MAX, GOAL_TITLE_MAX } from "@/lib/goals";
import { cleanPersonInput, type PersonInput } from "@/lib/people";
import { mergeTags } from "@/lib/tags";
import { DEFAULT_GOAL_ICON, DEFAULT_HABIT_ICON, resolveSemanticIcon } from "@/lib/semantic-icons";
import {
  applyWidgetOrder,
  moveWidget,
  nextWidgetSize,
  normalizeWidgetLayout,
  resetWidgetLayout,
  setWidgetSize,
  setWidgetVisible,
  type WidgetId,
} from "@/lib/widgets";
import {
  HISTORY_LIMIT,
  type CategoryKey,
  type NotificationItem,
  type NotificationSettings,
  type ScheduledNotification,
} from "@/lib/notifications/types";

type State = AppData & {
  _hydrated: boolean;
  /**
   * True while the workspace holds the generated demo persona. Never persisted
   * (`partialize`/`toAppData` whitelist plain workspace fields only) and never
   * exported — it exists so the UI can say "this is a demo" out loud.
   */
  demoMode: boolean;
  markHydrated: () => void;

  // roadmap ops
  addRoadmap: (title: string) => void;
  renameRoadmap: (id: string, title: string) => void;
  deleteRoadmap: (id: string) => void;
  importRoadmap: (roadmap: Roadmap) => void;
  replaceRoadmap: (id: string, roadmap: Roadmap) => void;

  addPhase: (roadmapId: string, title: string) => void;
  renamePhase: (roadmapId: string, phaseId: string, title: string) => void;
  deletePhase: (roadmapId: string, phaseId: string) => void;
  movePhase: (roadmapId: string, phaseId: string, dir: -1 | 1) => void;

  addTopic: (roadmapId: string, phaseId: string, title: string) => void;
  updateTopic: (roadmapId: string, phaseId: string, topicId: string, patch: Partial<Topic>) => void;
  deleteTopic: (roadmapId: string, phaseId: string, topicId: string) => void;
  moveTopic: (roadmapId: string, phaseId: string, topicId: string, dir: -1 | 1) => void;

  addSubtopic: (roadmapId: string, phaseId: string, topicId: string, title: string) => void;
  updateSubtopic: (
    roadmapId: string,
    phaseId: string,
    topicId: string,
    subtopicId: string,
    patch: Partial<Subtopic>,
  ) => void;
  deleteSubtopic: (roadmapId: string, phaseId: string, topicId: string, subtopicId: string) => void;

  addChecklistItem: (
    path: {
      roadmapId: string;
      phaseId: string;
      topicId: string;
      subtopicId?: string;
    },
    title: string,
  ) => void;
  updateChecklistItem: (
    path: {
      roadmapId: string;
      phaseId: string;
      topicId: string;
      subtopicId?: string;
    },
    itemId: string,
    patch: Partial<ChecklistItem>,
  ) => void;
  deleteChecklistItem: (
    path: {
      roadmapId: string;
      phaseId: string;
      topicId: string;
      subtopicId?: string;
    },
    itemId: string,
  ) => void;

  // hierarchical completion cascades
  setPhaseComplete: (roadmapId: string, phaseId: string, done: boolean) => void;
  setTopicComplete: (roadmapId: string, phaseId: string, topicId: string, done: boolean) => void;
  setSubtopicComplete: (
    roadmapId: string,
    phaseId: string,
    topicId: string,
    subtopicId: string,
    done: boolean,
  ) => void;

  // notes
  addNote: (partial?: Partial<Note>) => Note;
  updateNote: (id: string, patch: Partial<Note>) => void;
  duplicateNote: (id: string) => Note | null;
  deleteNote: (id: string) => void;

  // people (private social-learning journal)
  addPerson: (input: PersonInput) => Person;
  updatePerson: (id: string, patch: Partial<PersonInput>) => void;
  deletePerson: (id: string) => void;

  // projects
  addProject: (partial?: Partial<Project>) => Project;
  updateProject: (id: string, patch: Partial<Project>) => void;
  deleteProject: (id: string) => void;
  addProjectTask: (projectId: string, title: string) => void;
  updateProjectTask: (projectId: string, taskId: string, patch: Partial<ProjectTask>) => void;
  deleteProjectTask: (projectId: string, taskId: string) => void;

  // planner
  addPlannerTask: (partial: Partial<PlannerTask> & { date: string }) => void;
  updatePlannerTask: (id: string, patch: Partial<PlannerTask>) => void;
  deletePlannerTask: (id: string) => void;

  // habits
  addHabit: (title: string, icon?: string) => void;
  renameHabit: (id: string, title: string) => void;
  updateHabit: (id: string, patch: Partial<Habit>) => void;
  deleteHabit: (id: string) => void;
  toggleHabitToday: (id: string, dateISO?: string) => void;
  /** Protect one missed yesterday per workspace, no more than once every 14 days. */
  applyEmergencyFreeze: (habitId: string, missedDateISO?: string) => boolean;

  // goals (aims)
  addGoal: (input: { title: string; icon?: string; emoji?: string; note?: string }) => Goal;
  updateGoal: (id: string, patch: Partial<Pick<Goal, "title" | "emoji" | "note">>) => void;
  deleteGoal: (id: string) => void;
  /** Persists a drag-sort result; ids not on the list are ignored. */
  reorderGoals: (ids: string[]) => void;

  // personal monograph
  addCustomQuote: (input: { quote: string; author?: string }) => CustomQuote;
  updateCustomQuote: (id: string, patch: Partial<Pick<CustomQuote, "quote" | "author">>) => void;
  deleteCustomQuote: (id: string) => void;
  setQuoteFilterPreference: (preference: QuoteFilterPreference) => void;
  selectCustomQuote: (id: string | null) => void;

  addArchetypeTrait: (input: {
    text: string;
    category?: string;
    notes?: string;
    subTenets?: ArchetypeSubTenet[];
  }) => ArchetypeTrait;
  updateArchetypeTrait: (
    id: string,
    patch: Partial<Pick<ArchetypeTrait, "text" | "category" | "notes" | "subTenets">>,
  ) => void;
  deleteArchetypeTrait: (id: string) => void;
  reorderArchetypeTraits: (ids: string[]) => void;
  reflectOnArchetypeTrait: (id: string, at?: number) => void;

  addAntiSelfEntry: (input: { text: string; notes?: string }) => AntiSelfEntry;
  updateAntiSelfEntry: (id: string, patch: Partial<Pick<AntiSelfEntry, "text" | "notes">>) => void;
  deleteAntiSelfEntry: (id: string) => void;
  reorderAntiSelfEntries: (ids: string[]) => void;

  setBirthDate: (birthDate: string | null) => void;
  setAgeDisplayUnit: (unit: "weeks" | "days") => void;
  setStopwatchEnabled: (enabled: boolean) => void;

  // universal stopwatches
  addStopwatch: (input: { title: string; icon?: string }) => Stopwatch;
  updateStopwatch: (id: string, patch: Partial<Pick<Stopwatch, "title" | "icon">>) => void;
  deleteStopwatch: (id: string) => void;
  startStopwatch: (id: string, at?: number) => void;
  pauseStopwatch: (id: string, at?: number) => void;
  finishStopwatch: (id: string, note?: string, at?: number) => void;
  updateStopwatchRunNote: (stopwatchId: string, runId: string, note: string) => void;

  // profile / prefs
  updateProfile: (patch: Partial<Profile>) => void;
  updatePreferences: (patch: Partial<Preferences>) => void;
  setModuleEnabled: (key: ModuleKey, enabled: boolean) => void;
  setModuleOrder: (order: ModuleKey[]) => void;

  // focus (Pomodoro)
  addFocusSession: (input: {
    minutes: number;
    mode: "focus" | "break";
    task?: string;
    startedAt?: number;
  }) => FocusSession;
  updateFocusSettings: (patch: Partial<FocusSettings>) => void;

  // cgpa
  addCgpaSemester: (number: number) => CgpaSemester;
  updateCgpaSemester: (id: string, patch: Partial<Pick<CgpaSemester, "number">>) => void;
  deleteCgpaSemester: (id: string) => void;
  addCgpaSubject: (
    semesterId: string,
    partial: Pick<CgpaSubject, "name"> & Partial<CgpaSubject>,
  ) => CgpaSubject;
  updateCgpaSubject: (semesterId: string, subjectId: string, patch: Partial<CgpaSubject>) => void;
  deleteCgpaSubject: (semesterId: string, subjectId: string) => void;

  // coding / DSA prep
  addCodingProblem: (
    partial: Pick<CodingProblem, "title" | "solvedAt"> & Partial<CodingProblem>,
  ) => CodingProblem;
  updateCodingProblem: (id: string, patch: Partial<CodingProblem>) => void;
  deleteCodingProblem: (id: string) => void;
  setCodeRating: (rating: number) => void;

  // career / placements
  addJobApplication: (
    partial: Pick<JobApplication, "company"> & Partial<JobApplication>,
  ) => JobApplication;
  updateJobApplication: (id: string, patch: Partial<JobApplication>) => void;
  deleteJobApplication: (id: string) => void;
  addInterviewRound: (applicationId: string, partial: Partial<InterviewRound>) => InterviewRound;
  updateInterviewRound: (
    applicationId: string,
    roundId: string,
    patch: Partial<InterviewRound>,
  ) => void;
  deleteInterviewRound: (applicationId: string, roundId: string) => void;

  // expenses
  addTransaction: (
    partial: Pick<Transaction, "title" | "amount" | "type"> & Partial<Transaction>,
  ) => Transaction;
  updateTransaction: (id: string, patch: Partial<Omit<Transaction, "id">>) => void;
  deleteTransaction: (id: string) => void;
  setMonthlyExpenseBudget: (amount: number) => void;
  /** Adds tags to the reusable expense palette without creating duplicates. */
  rememberExpenseTags: (tags: readonly string[]) => void;
  /**
   * Persist a manual order for the given transaction ids.
   *
   * The ids may be a *subset* (a filtered month, a search result): they simply
   * swap the positions they already own, so hidden rows never move.
   */
  setTransactionOrder: (ids: string[]) => void;

  // dashboard widgets
  /** Replace the whole layout (already normalised by the caller or not). */
  setWidgets: (layout: WidgetPlacement[]) => void;
  /** Show/hide a widget. */
  toggleWidget: (id: WidgetId, visible?: boolean) => void;
  /** Cycle a widget through its allowed sizes. */
  resizeWidget: (id: WidgetId) => void;
  /** Apply a drag-sort result (visible ids only). */
  reorderWidgets: (orderedIds: string[]) => void;
  /** Move a widget to an absolute index (used by the a11y list controls). */
  moveWidgetTo: (id: WidgetId, index: number) => void;
  /** Restore the shipped dashboard. */
  resetWidgets: () => void;

  // notifications
  pushNotification: (
    input: Omit<NotificationItem, "id" | "createdAt" | "read" | "delivered" | "origin"> &
      Partial<Pick<NotificationItem, "read" | "delivered" | "origin">>,
  ) => NotificationItem | null;
  markNotificationRead: (id: string, read?: boolean) => void;
  markAllNotificationsRead: () => void;
  deleteNotification: (id: string) => void;
  clearNotifications: () => void;
  updateNotificationSettings: (patch: Partial<NotificationSettings>) => void;
  setNotificationCategory: (
    key: CategoryKey,
    patch: Partial<{ enabled: boolean; time: string }>,
  ) => void;
  scheduleNotification: (
    input: Omit<ScheduledNotification, "id" | "status" | "origin"> &
      Partial<Pick<ScheduledNotification, "status" | "origin">>,
  ) => ScheduledNotification;
  cancelScheduled: (id: string) => void;

  // backup
  exportJSON: () => string;
  importJSON: (input: string) => { ok: boolean; error?: string };
  resetAll: () => void;

  // demo workspace (showcase / viva mode)
  /** Snapshot the real workspace, then adopt the demo. False (and no change) if it can't. */
  loadDemoWorkspace: () => boolean;
  /** Restore the snapshot taken by `loadDemoWorkspace`. */
  exitDemoWorkspace: () => boolean;
  /** Boot-time guard: restore the real workspace if a demo was left running. */
  recoverFromDemo: () => boolean;
};

export const STORAGE_KEY = "skillsync:data:v1";

/** Current visibility of a widget in a layout. */
function isVisible(layout: WidgetPlacement[], id: string): boolean {
  return layout.find((entry) => entry.id === id)?.visible ?? true;
}

/** Current size of a widget in a layout. */
function sizeOf(layout: WidgetPlacement[], id: string): WidgetPlacement["size"] {
  return layout.find((entry) => entry.id === id)?.size ?? "tile";
}

function findTopic(
  state: AppData,
  roadmapId: string,
  phaseId: string,
  topicId: string,
): Topic | undefined {
  return state.roadmaps
    .find((r) => r.id === roadmapId)
    ?.phases.find((p) => p.id === phaseId)
    ?.topics.find((t) => t.id === topicId);
}

// ---------- helpers ----------
function updateRoadmap(state: State, id: string, fn: (r: Roadmap) => Roadmap): Partial<State> {
  return {
    roadmaps: state.roadmaps.map((r) => (r.id === id ? fn(r) : r)),
  };
}

function updatePhase(
  state: State,
  roadmapId: string,
  phaseId: string,
  fn: (p: Phase) => Phase,
): Partial<State> {
  return updateRoadmap(state, roadmapId, (r) => ({
    ...r,
    phases: r.phases.map((p) => (p.id === phaseId ? fn(p) : p)),
  }));
}

function updateTopicIn(
  state: State,
  roadmapId: string,
  phaseId: string,
  topicId: string,
  fn: (t: Topic) => Topic,
): Partial<State> {
  return updatePhase(state, roadmapId, phaseId, (p) => ({
    ...p,
    topics: p.topics.map((t) => (t.id === topicId ? fn(t) : t)),
  }));
}

function move<T>(arr: T[], idx: number, dir: -1 | 1): T[] {
  const j = idx + dir;
  if (j < 0 || j >= arr.length) return arr;
  const copy = arr.slice();
  const [item] = copy.splice(idx, 1);
  copy.splice(j, 0, item);
  return copy;
}

/** Reorders known ids without dropping records added by another interaction. */
function applyStableOrder<T extends { id: string }>(items: T[], ids: string[]): T[] {
  const byId = new Map(items.map((item) => [item.id, item]));
  const known = ids.filter((id, index) => byId.has(id) && ids.indexOf(id) === index);
  if (known.length < 2) return items;
  const ordered = known.map((id) => byId.get(id)).filter((item): item is T => Boolean(item));
  for (const item of items) if (!known.includes(item.id)) ordered.push(item);
  return ordered;
}

function cleanPersonalText(input: string, max: number): string {
  return input.trim().replace(/\s+/g, " ").slice(0, max);
}

// Cascade: set every checklist item + subtopic.done inside a subtopic.
function propagateSubtopic(sub: Subtopic, done: boolean): Subtopic {
  return {
    ...sub,
    done,
    checklist: sub.checklist.map((c) => ({ ...c, done })),
  };
}
// Cascade: set every checklist + subtopics under a topic.
function propagateTopic(topic: Topic, done: boolean): Topic {
  return {
    ...topic,
    done,
    checklist: topic.checklist.map((c) => ({ ...c, done })),
    subtopics: topic.subtopics.map((s) => propagateSubtopic(s, done)),
  };
}
// Reverse-sync: subtopic.done ↔ all its checklist items done.
function normalizeSubtopic(sub: Subtopic): Subtopic {
  if (sub.checklist.length === 0) return sub;
  const allDone = sub.checklist.every((c) => c.done);
  if (sub.done === allDone) return sub;
  return { ...sub, done: allDone };
}
// Reverse-sync: topic.done ↔ (all its checklist done AND all subtopics done).
function normalizeTopic(topic: Topic): Topic {
  const next: Topic = {
    ...topic,
    subtopics: topic.subtopics.map(normalizeSubtopic),
  };
  const checksAllDone = next.checklist.length === 0 || next.checklist.every((c) => c.done);
  const subsAllDone = next.subtopics.length === 0 || next.subtopics.every((s) => s.done);
  const hasAny = next.checklist.length > 0 || next.subtopics.length > 0;
  const allDone = hasAny && checksAllDone && subsAllDone;
  if (next.done === allDone) return next;
  return { ...next, done: allDone };
}

/** The plain-data subset of the store — what gets persisted and exported. */
export function toAppData(state: AppData): AppData {
  return {
    schemaVersion: state.schemaVersion,
    roadmaps: state.roadmaps,
    notes: state.notes,
    projects: state.projects,
    people: state.people,
    planner: state.planner,
    habits: state.habits,
    habitLogs: state.habitLogs,
    goals: state.goals,
    archetypeTraits: state.archetypeTraits,
    customQuotes: state.customQuotes,
    quoteFilterPreference: state.quoteFilterPreference,
    selectedCustomQuoteId: state.selectedCustomQuoteId,
    antiSelfEntries: state.antiSelfEntries,
    birthDate: state.birthDate,
    ageDisplayUnit: state.ageDisplayUnit,
    stopwatches: state.stopwatches,
    stopwatchEnabled: state.stopwatchEnabled,
    profile: state.profile,
    preferences: state.preferences,
    expenses: state.expenses,
    focus: state.focus,
    cgpa: state.cgpa,
    notifications: state.notifications,
    coding: state.coding,
    career: state.career,
    widgets: state.widgets,
  };
}

export const useAppStore = create<State>()(
  persist<State, [], [], AppData>(
    (set, get) => ({
      ...createInitialData(),
      _hydrated: false,
      demoMode: false,
      markHydrated: () => set({ _hydrated: true }),

      addRoadmap: (title) =>
        set((s) => ({
          roadmaps: [
            ...s.roadmaps,
            {
              id: newId(),
              title,
              subtitle: "",
              color: "#7c3aed",
              phases: [],
              createdAt: Date.now(),
            },
          ],
        })),
      renameRoadmap: (id, title) => set((s) => updateRoadmap(s, id, (r) => ({ ...r, title }))),
      deleteRoadmap: (id) => set((s) => ({ roadmaps: s.roadmaps.filter((r) => r.id !== id) })),
      importRoadmap: (roadmap) => set((s) => ({ roadmaps: [...s.roadmaps, roadmap] })),
      replaceRoadmap: (id, roadmap) =>
        set((s) => ({
          roadmaps: s.roadmaps.map((r) => (r.id === id ? roadmap : r)),
        })),

      addPhase: (roadmapId, title) =>
        set((s) =>
          updateRoadmap(s, roadmapId, (r) => ({
            ...r,
            phases: [...r.phases, { id: newId(), title, topics: [], createdAt: Date.now() }],
          })),
        ),
      renamePhase: (roadmapId, phaseId, title) =>
        set((s) => updatePhase(s, roadmapId, phaseId, (p) => ({ ...p, title }))),
      deletePhase: (roadmapId, phaseId) =>
        set((s) =>
          updateRoadmap(s, roadmapId, (r) => ({
            ...r,
            phases: r.phases.filter((p) => p.id !== phaseId),
          })),
        ),
      movePhase: (roadmapId, phaseId, dir) =>
        set((s) =>
          updateRoadmap(s, roadmapId, (r) => {
            const idx = r.phases.findIndex((p) => p.id === phaseId);
            if (idx < 0) return r;
            return { ...r, phases: move(r.phases, idx, dir) };
          }),
        ),

      addTopic: (roadmapId, phaseId, title) =>
        set((s) =>
          updatePhase(s, roadmapId, phaseId, (p) => ({
            ...p,
            topics: [
              ...p.topics,
              {
                id: newId(),
                title,
                done: false,
                notes: "",
                resources: [],
                subtopics: [],
                checklist: [],
                createdAt: Date.now(),
                completedAt: null,
              },
            ],
          })),
        ),
      updateTopic: (roadmapId, phaseId, topicId, patch) =>
        set((s) =>
          updateTopicIn(s, roadmapId, phaseId, topicId, (t) => ({
            ...t,
            ...patch,
          })),
        ),
      deleteTopic: (roadmapId, phaseId, topicId) =>
        set((s) =>
          updatePhase(s, roadmapId, phaseId, (p) => ({
            ...p,
            topics: p.topics.filter((t) => t.id !== topicId),
          })),
        ),
      moveTopic: (roadmapId, phaseId, topicId, dir) =>
        set((s) =>
          updatePhase(s, roadmapId, phaseId, (p) => {
            const idx = p.topics.findIndex((t) => t.id === topicId);
            if (idx < 0) return p;
            return { ...p, topics: move(p.topics, idx, dir) };
          }),
        ),

      addSubtopic: (roadmapId, phaseId, topicId, title) =>
        set((s) =>
          updateTopicIn(s, roadmapId, phaseId, topicId, (t) => ({
            ...t,
            subtopics: [
              ...t.subtopics,
              {
                id: newId(),
                title,
                done: false,
                notes: "",
                resources: [],
                checklist: [],
                createdAt: Date.now(),
              },
            ],
          })),
        ),
      updateSubtopic: (roadmapId, phaseId, topicId, subtopicId, patch) =>
        set((s) =>
          updateTopicIn(s, roadmapId, phaseId, topicId, (t) =>
            normalizeTopic({
              ...t,
              subtopics: t.subtopics.map((sub) =>
                sub.id === subtopicId ? { ...sub, ...patch } : sub,
              ),
            }),
          ),
        ),
      deleteSubtopic: (roadmapId, phaseId, topicId, subtopicId) =>
        set((s) =>
          updateTopicIn(s, roadmapId, phaseId, topicId, (t) =>
            normalizeTopic({
              ...t,
              subtopics: t.subtopics.filter((sub) => sub.id !== subtopicId),
            }),
          ),
        ),

      addChecklistItem: (path, title) =>
        set((s) =>
          updateTopicIn(s, path.roadmapId, path.phaseId, path.topicId, (t) => {
            const item: ChecklistItem = {
              id: newId(),
              title,
              done: false,
              createdAt: Date.now(),
            };
            if (path.subtopicId) {
              return normalizeTopic({
                ...t,
                subtopics: t.subtopics.map((sub) =>
                  sub.id === path.subtopicId
                    ? { ...sub, checklist: [...sub.checklist, item] }
                    : sub,
                ),
              });
            }
            return normalizeTopic({
              ...t,
              checklist: [...t.checklist, item],
            });
          }),
        ),
      updateChecklistItem: (path, itemId, patch) =>
        set((s) => {
          const topic = findTopic(s, path.roadmapId, path.phaseId, path.topicId);
          if (!topic) return {};
          const prevPct = topicPct(topic);
          let nextTopic: Topic;
          if (path.subtopicId) {
            nextTopic = normalizeTopic({
              ...topic,
              subtopics: topic.subtopics.map((sub) =>
                sub.id === path.subtopicId
                  ? {
                      ...sub,
                      checklist: sub.checklist.map((c) =>
                        c.id === itemId ? { ...c, ...patch } : c,
                      ),
                    }
                  : sub,
              ),
            });
          } else {
            nextTopic = normalizeTopic({
              ...topic,
              checklist: topic.checklist.map((c) => (c.id === itemId ? { ...c, ...patch } : c)),
            });
          }
          const nextPct = topicPct(nextTopic);
          const crossed = prevPct < 100 && nextPct === 100;
          const withStamp: Topic = crossed
            ? { ...nextTopic, completedAt: Date.now() }
            : nextPct < 100
              ? { ...nextTopic, completedAt: null }
              : nextTopic;
          return updateTopicIn(s, path.roadmapId, path.phaseId, path.topicId, () => withStamp);
        }),
      deleteChecklistItem: (path, itemId) =>
        set((s) =>
          updateTopicIn(s, path.roadmapId, path.phaseId, path.topicId, (t) => {
            if (path.subtopicId) {
              return normalizeTopic({
                ...t,
                subtopics: t.subtopics.map((sub) =>
                  sub.id === path.subtopicId
                    ? {
                        ...sub,
                        checklist: sub.checklist.filter((c) => c.id !== itemId),
                      }
                    : sub,
                ),
              });
            }
            return normalizeTopic({
              ...t,
              checklist: t.checklist.filter((c) => c.id !== itemId),
            });
          }),
        ),

      setSubtopicComplete: (roadmapId, phaseId, topicId, subtopicId, done) =>
        set((s) => {
          const topic = findTopic(s, roadmapId, phaseId, topicId);
          const sub = topic?.subtopics.find((x) => x.id === subtopicId);
          if (!topic || !sub) return {};
          const nextTopic = normalizeTopic({
            ...topic,
            subtopics: topic.subtopics.map((x) =>
              x.id === subtopicId ? propagateSubtopic(x, done) : x,
            ),
          });
          const crossed = topicPct(topic) < 100 && topicPct(nextTopic) === 100;
          const withStamp = crossed ? { ...nextTopic, completedAt: Date.now() } : nextTopic;
          return updateTopicIn(s, roadmapId, phaseId, topicId, () => withStamp);
        }),
      setTopicComplete: (roadmapId, phaseId, topicId, done) =>
        set((s) => {
          const topic = findTopic(s, roadmapId, phaseId, topicId);
          if (!topic) return {};
          const next: Topic = {
            ...propagateTopic(topic, done),
            completedAt: done ? Date.now() : null,
          };
          return updateTopicIn(s, roadmapId, phaseId, topicId, () => next);
        }),
      setPhaseComplete: (roadmapId, phaseId, done) =>
        set((s) =>
          updatePhase(s, roadmapId, phaseId, (p) => ({
            ...p,
            topics: p.topics.map((t) => propagateTopic(t, done)),
          })),
        ),

      addNote: (partial) => {
        const now = Date.now();
        const note: Note = {
          id: newId(),
          title: partial?.title ?? "Untitled note",
          body: partial?.body ?? "",
          tags: partial?.tags ?? [],
          pinned: partial?.pinned ?? false,
          notebook: partial?.notebook?.trim() || "General",
          archived: partial?.archived ?? false,
          linkedTo: partial?.linkedTo ?? null,
          createdAt: now,
          updatedAt: now,
        };
        set((s) => ({ notes: [note, ...s.notes] }));
        return note;
      },
      updateNote: (id, patch) =>
        set((s) => ({
          notes: s.notes.map((n) => (n.id === id ? { ...n, ...patch, updatedAt: Date.now() } : n)),
        })),
      duplicateNote: (id) => {
        const source = get().notes.find((note) => note.id === id);
        if (!source) return null;
        const now = Date.now();
        const copy: Note = {
          ...source,
          id: newId(),
          title: `${source.title || "Untitled note"} copy`,
          pinned: false,
          archived: false,
          createdAt: now,
          updatedAt: now,
        };
        set((state) => ({ notes: [copy, ...state.notes] }));
        return copy;
      },
      deleteNote: (id) => set((s) => ({ notes: s.notes.filter((n) => n.id !== id) })),

      addPerson: (input) => {
        const person = cleanPersonInput(input, { id: newId(), now: Date.now() });
        set((s) => ({ people: [person, ...s.people] }));
        return person;
      },
      updatePerson: (id, patch) =>
        set((s) => ({
          people: s.people.map((person) => {
            if (person.id !== id) return person;
            const now = Date.now();
            const next = cleanPersonInput({ ...person, ...patch }, { id, now });
            return { ...next, createdAt: person.createdAt, updatedAt: now };
          }),
        })),
      deletePerson: (id) => set((s) => ({ people: s.people.filter((p) => p.id !== id) })),

      addProject: (partial) => {
        const project: Project = {
          id: newId(),
          title: partial?.title ?? "New project",
          description: partial?.description ?? "",
          status: partial?.status ?? "planning",
          progress: partial?.progress ?? 0,
          deadline: partial?.deadline ?? null,
          techStack: partial?.techStack ?? [],
          tasks: partial?.tasks ?? [],
          notes: partial?.notes ?? "",
          githubUrl: partial?.githubUrl ?? "",
          createdAt: Date.now(),
        };
        set((s) => ({ projects: [project, ...s.projects] }));
        return project;
      },
      updateProject: (id, patch) =>
        set((s) => ({
          projects: s.projects.map((p) => (p.id === id ? { ...p, ...patch } : p)),
        })),
      deleteProject: (id) => set((s) => ({ projects: s.projects.filter((p) => p.id !== id) })),
      addProjectTask: (projectId, title) =>
        set((s) => ({
          projects: s.projects.map((p) =>
            p.id === projectId
              ? {
                  ...p,
                  tasks: [...p.tasks, { id: newId(), title, done: false }],
                }
              : p,
          ),
        })),
      updateProjectTask: (projectId, taskId, patch) =>
        set((s) => ({
          projects: s.projects.map((p) =>
            p.id === projectId
              ? {
                  ...p,
                  tasks: p.tasks.map((t) => (t.id === taskId ? { ...t, ...patch } : t)),
                }
              : p,
          ),
        })),
      deleteProjectTask: (projectId, taskId) =>
        set((s) => ({
          projects: s.projects.map((p) =>
            p.id === projectId ? { ...p, tasks: p.tasks.filter((t) => t.id !== taskId) } : p,
          ),
        })),

      addPlannerTask: (partial) =>
        set((s) => ({
          planner: [
            ...s.planner,
            {
              id: newId(),
              title: partial.title ?? "New task",
              date: partial.date,
              time: partial.time ?? "",
              done: partial.done ?? false,
              priority: partial.priority ?? "medium",
              doneAt: partial.doneAt ?? null,
              createdAt: Date.now(),
            },
          ],
        })),
      updatePlannerTask: (id, patch) =>
        set((s) => {
          const task = s.planner.find((t) => t.id === id);
          let doneAt = task?.doneAt ?? null;
          if (patch.done === true && !task?.done) doneAt = Date.now();
          if (patch.done === false) doneAt = null;
          return {
            planner: s.planner.map((t) => (t.id === id ? { ...t, ...patch, doneAt } : t)),
          };
        }),
      deletePlannerTask: (id) => set((s) => ({ planner: s.planner.filter((t) => t.id !== id) })),

      addHabit: (title, icon = DEFAULT_HABIT_ICON) =>
        set((s) => ({
          habits: [
            ...s.habits,
            {
              id: newId(),
              title,
              // `emoji` is retained as the persisted key for backup compatibility.
              emoji: resolveSemanticIcon(icon, DEFAULT_HABIT_ICON),
              createdAt: Date.now(),
              startDate: todayISO(),
            },
          ],
        })),
      renameHabit: (id, title) =>
        set((s) => ({
          habits: s.habits.map((h) => (h.id === id ? { ...h, title } : h)),
        })),
      updateHabit: (id, patch) =>
        set((s) => ({
          habits: s.habits.map((h) =>
            h.id === id
              ? {
                  ...h,
                  ...patch,
                  ...(patch.emoji !== undefined
                    ? { emoji: resolveSemanticIcon(patch.emoji, DEFAULT_HABIT_ICON) }
                    : {}),
                }
              : h,
          ),
        })),
      deleteHabit: (id) =>
        set((s) => ({
          habits: s.habits.filter((h) => h.id !== id),
          habitLogs: s.habitLogs.filter((l) => l.habitId !== id),
        })),
      toggleHabitToday: (id, dateISO) => {
        const date = dateISO ?? todayISO();
        const existing = get().habitLogs.find((l) => l.habitId === id && l.date === date);
        if (existing) {
          set((s) => ({
            habitLogs: s.habitLogs.filter((l) => !(l.habitId === id && l.date === date)),
          }));
        } else {
          set((s) => ({ habitLogs: [...s.habitLogs, { habitId: id, date, kind: "check-in" }] }));
        }
      },
      applyEmergencyFreeze: (habitId, missedDateISO) => {
        const state = get();
        const today = todayISO();
        const candidate = emergencyFreezeCandidate(state.habits, state.habitLogs, today);
        const missedDate = missedDateISO ?? candidate?.date;
        if (!candidate || candidate.habitId !== habitId || candidate.date !== missedDate)
          return false;
        set((s) => ({
          habitLogs: [
            ...s.habitLogs,
            { habitId, date: candidate.date, kind: "freeze", freezeUsedAt: today },
          ],
        }));
        return true;
      },

      updateProfile: (patch) => set((s) => ({ profile: { ...s.profile, ...patch } })),
      updatePreferences: (patch) =>
        set((s) => ({
          preferences: {
            ...s.preferences,
            ...patch,
            modules: { ...s.preferences.modules, ...(patch.modules ?? {}) },
          },
        })),
      setModuleEnabled: (key, enabled) =>
        set((s) => ({
          preferences: {
            ...s.preferences,
            modules: { ...s.preferences.modules, [key]: enabled },
          },
        })),
      setModuleOrder: (order) =>
        set((s) => ({
          preferences: {
            ...s.preferences,
            moduleOrder: order,
          },
        })),
      addGoal: (input) => {
        const goal = createGoal(input);
        set((s) => ({ goals: [...s.goals, goal] }));
        return goal;
      },
      updateGoal: (id, patch) =>
        set((s) => ({
          goals: s.goals.map((g) =>
            g.id === id
              ? {
                  ...g,
                  ...patch,
                  ...(patch.title !== undefined
                    ? { title: cleanGoalText(patch.title, GOAL_TITLE_MAX) }
                    : {}),
                  ...(patch.note !== undefined
                    ? { note: cleanGoalText(patch.note, GOAL_NOTE_MAX) }
                    : {}),
                  ...(patch.emoji !== undefined
                    ? { emoji: resolveSemanticIcon(patch.emoji, DEFAULT_GOAL_ICON) }
                    : {}),
                }
              : g,
          ),
        })),
      deleteGoal: (id) => set((s) => ({ goals: s.goals.filter((g) => g.id !== id) })),
      reorderGoals: (ids) =>
        set((s) => {
          const byId = new Map(s.goals.map((g) => [g.id, g]));
          // Only ids that really are on the list take part, and they fill the
          // slots the listed aims already occupied — a stale id can never
          // shift or drop the others.
          const known = ids.filter((id) => byId.has(id));
          if (known.length < 2) return {};
          const slots: number[] = [];
          s.goals.forEach((g, index) => {
            if (known.includes(g.id)) slots.push(index);
          });
          const next = [...s.goals];
          known.forEach((id, order) => {
            const slot = slots[order];
            const goal = byId.get(id);
            if (slot === undefined || !goal) return;
            next[slot] = goal;
          });
          return { goals: next };
        }),

      addCustomQuote: (input) => {
        const now = Date.now();
        const quote: CustomQuote = {
          id: newId(),
          quote: input.quote.trim().slice(0, 1200),
          author: cleanPersonalText(input.author || "Me", 120) || "Me",
          createdAt: now,
          updatedAt: now,
        };
        set((s) => ({
          customQuotes: [...s.customQuotes, quote],
          selectedCustomQuoteId: quote.id,
        }));
        return quote;
      },
      updateCustomQuote: (id, patch) =>
        set((s) => ({
          customQuotes: s.customQuotes.map((item) =>
            item.id === id
              ? {
                  ...item,
                  ...(patch.quote !== undefined
                    ? { quote: patch.quote.trim().slice(0, 1200) }
                    : {}),
                  ...(patch.author !== undefined
                    ? { author: cleanPersonalText(patch.author, 120) || "Me" }
                    : {}),
                  updatedAt: Date.now(),
                }
              : item,
          ),
        })),
      deleteCustomQuote: (id) =>
        set((s) => {
          const remaining = s.customQuotes.filter((item) => item.id !== id);
          return {
            customQuotes: remaining,
            selectedCustomQuoteId:
              s.selectedCustomQuoteId === id ? (remaining[0]?.id ?? null) : s.selectedCustomQuoteId,
          };
        }),
      setQuoteFilterPreference: (quoteFilterPreference) => set({ quoteFilterPreference }),
      selectCustomQuote: (selectedCustomQuoteId) => set({ selectedCustomQuoteId }),

      addArchetypeTrait: (input) => {
        const now = Date.now();
        const trait: ArchetypeTrait = {
          id: newId(),
          text: cleanPersonalText(input.text, 280),
          category: cleanPersonalText(input.category ?? "", 80),
          notes: (input.notes ?? "").trim().slice(0, 2400),
          subTenets: (input.subTenets ?? [])
            .map((sub) => ({ id: sub.id || newId(), text: cleanPersonalText(sub.text, 240) }))
            .filter((sub) => sub.text.length > 0),
          createdAt: now,
          updatedAt: now,
          sortOrder: get().archetypeTraits.length,
          lastReflectedAt: null,
          reflectionCount: 0,
        };
        set((s) => ({ archetypeTraits: [...s.archetypeTraits, trait] }));
        return trait;
      },
      updateArchetypeTrait: (id, patch) =>
        set((s) => ({
          archetypeTraits: s.archetypeTraits.map((trait) =>
            trait.id === id
              ? {
                  ...trait,
                  ...(patch.text !== undefined ? { text: cleanPersonalText(patch.text, 280) } : {}),
                  ...(patch.category !== undefined
                    ? { category: cleanPersonalText(patch.category, 80) }
                    : {}),
                  ...(patch.notes !== undefined
                    ? { notes: patch.notes.trim().slice(0, 2400) }
                    : {}),
                  ...(patch.subTenets !== undefined
                    ? {
                        subTenets: patch.subTenets
                          .map((sub) => ({
                            id: sub.id || newId(),
                            text: cleanPersonalText(sub.text, 240),
                          }))
                          .filter((sub) => sub.text.length > 0),
                      }
                    : {}),
                  updatedAt: Date.now(),
                }
              : trait,
          ),
        })),
      deleteArchetypeTrait: (id) =>
        set((s) => ({
          archetypeTraits: s.archetypeTraits
            .filter((trait) => trait.id !== id)
            .map((trait, sortOrder) => ({ ...trait, sortOrder })),
        })),
      reorderArchetypeTraits: (ids) =>
        set((s) => ({
          archetypeTraits: applyStableOrder(s.archetypeTraits, ids).map((trait, sortOrder) => ({
            ...trait,
            sortOrder,
          })),
        })),
      reflectOnArchetypeTrait: (id, at = Date.now()) =>
        set((s) => ({
          archetypeTraits: s.archetypeTraits.map((trait) =>
            trait.id === id
              ? {
                  ...trait,
                  lastReflectedAt: at,
                  reflectionCount: trait.reflectionCount + 1,
                  updatedAt: at,
                }
              : trait,
          ),
        })),

      addAntiSelfEntry: (input) => {
        const now = Date.now();
        const entry: AntiSelfEntry = {
          id: newId(),
          text: cleanPersonalText(input.text, 280),
          notes: (input.notes ?? "").trim().slice(0, 2400),
          createdAt: now,
          updatedAt: now,
          sortOrder: get().antiSelfEntries.length,
        };
        set((s) => ({ antiSelfEntries: [...s.antiSelfEntries, entry] }));
        return entry;
      },
      updateAntiSelfEntry: (id, patch) =>
        set((s) => ({
          antiSelfEntries: s.antiSelfEntries.map((entry) =>
            entry.id === id
              ? {
                  ...entry,
                  ...(patch.text !== undefined ? { text: cleanPersonalText(patch.text, 280) } : {}),
                  ...(patch.notes !== undefined
                    ? { notes: patch.notes.trim().slice(0, 2400) }
                    : {}),
                  updatedAt: Date.now(),
                }
              : entry,
          ),
        })),
      deleteAntiSelfEntry: (id) =>
        set((s) => ({
          antiSelfEntries: s.antiSelfEntries
            .filter((entry) => entry.id !== id)
            .map((entry, sortOrder) => ({ ...entry, sortOrder })),
        })),
      reorderAntiSelfEntries: (ids) =>
        set((s) => ({
          antiSelfEntries: applyStableOrder(s.antiSelfEntries, ids).map((entry, sortOrder) => ({
            ...entry,
            sortOrder,
          })),
        })),

      setBirthDate: (birthDate) =>
        set({ birthDate: birthDate && /^\d{4}-\d{2}-\d{2}$/.test(birthDate) ? birthDate : null }),
      setAgeDisplayUnit: (ageDisplayUnit) => set({ ageDisplayUnit }),
      setStopwatchEnabled: (stopwatchEnabled) => set({ stopwatchEnabled }),

      addStopwatch: (input) => {
        const stopwatch: Stopwatch = {
          id: newId(),
          title: cleanPersonalText(input.title, 100) || "Untitled timer",
          icon: cleanPersonalText(input.icon ?? "Timer", 32) || "Timer",
          createdAt: Date.now(),
          status: "idle",
          startedAt: null,
          accumulatedMs: 0,
          history: [],
        };
        set((s) => ({ stopwatches: [...s.stopwatches, stopwatch], stopwatchEnabled: true }));
        return stopwatch;
      },
      updateStopwatch: (id, patch) =>
        set((s) => ({
          stopwatches: s.stopwatches.map((timer) =>
            timer.id === id
              ? {
                  ...timer,
                  ...(patch.title !== undefined
                    ? { title: cleanPersonalText(patch.title, 100) || timer.title }
                    : {}),
                  ...(patch.icon !== undefined
                    ? { icon: cleanPersonalText(patch.icon, 32) || "Timer" }
                    : {}),
                }
              : timer,
          ),
        })),
      deleteStopwatch: (id) =>
        set((s) => ({ stopwatches: s.stopwatches.filter((timer) => timer.id !== id) })),
      startStopwatch: (id, at = Date.now()) =>
        set((s) => ({
          stopwatches: s.stopwatches.map((timer) =>
            timer.id === id && timer.status !== "running"
              ? { ...timer, status: "running" as const, startedAt: at }
              : timer,
          ),
        })),
      pauseStopwatch: (id, at = Date.now()) =>
        set((s) => ({
          stopwatches: s.stopwatches.map((timer) => {
            if (timer.id !== id || timer.status !== "running") return timer;
            const activeMs = timer.startedAt === null ? 0 : Math.max(0, at - timer.startedAt);
            return {
              ...timer,
              status: "paused" as const,
              startedAt: null,
              accumulatedMs: timer.accumulatedMs + activeMs,
            };
          }),
        })),
      finishStopwatch: (id, note = "", at = Date.now()) =>
        set((s) => ({
          stopwatches: s.stopwatches.map((timer) => {
            if (timer.id !== id || timer.status === "idle") return timer;
            const activeMs =
              timer.status === "running" && timer.startedAt !== null
                ? Math.max(0, at - timer.startedAt)
                : 0;
            return {
              ...timer,
              status: "idle" as const,
              startedAt: null,
              accumulatedMs: 0,
              history: [
                {
                  id: newId(),
                  durationMs: timer.accumulatedMs + activeMs,
                  endedAt: at,
                  note: note.trim().slice(0, 1200),
                },
                ...timer.history,
              ],
            };
          }),
        })),
      updateStopwatchRunNote: (stopwatchId, runId, note) =>
        set((s) => ({
          stopwatches: s.stopwatches.map((timer) =>
            timer.id === stopwatchId
              ? {
                  ...timer,
                  history: timer.history.map((run) =>
                    run.id === runId ? { ...run, note: note.trim().slice(0, 1200) } : run,
                  ),
                }
              : timer,
          ),
        })),

      addFocusSession: (input) => {
        const session: FocusSession = {
          id: newId(),
          startedAt: input.startedAt ?? Date.now(),
          minutes: input.minutes,
          mode: input.mode,
          task: input.task ?? "",
        };
        set((s) => ({
          focus: { ...s.focus, sessions: [...s.focus.sessions, session] },
        }));
        return session;
      },
      updateFocusSettings: (patch) =>
        set((s) => ({
          focus: { ...s.focus, settings: { ...s.focus.settings, ...patch } },
        })),

      addCgpaSemester: (number) => {
        const semester: CgpaSemester = { id: newId(), number, subjects: [] };
        set((s) => ({
          cgpa: { ...s.cgpa, semesters: [...s.cgpa.semesters, semester] },
        }));
        return semester;
      },
      updateCgpaSemester: (id, patch) =>
        set((s) => ({
          cgpa: {
            ...s.cgpa,
            semesters: s.cgpa.semesters.map((x) => (x.id === id ? { ...x, ...patch } : x)),
          },
        })),
      deleteCgpaSemester: (id) =>
        set((s) => ({
          cgpa: { ...s.cgpa, semesters: s.cgpa.semesters.filter((x) => x.id !== id) },
        })),
      addCgpaSubject: (semesterId, partial) => {
        const subject: CgpaSubject = {
          id: newId(),
          name: partial.name,
          code: partial.code ?? "",
          credits: partial.credits ?? 3,
          grade: partial.grade ?? "O",
        };
        set((s) => ({
          cgpa: {
            ...s.cgpa,
            semesters: s.cgpa.semesters.map((x) =>
              x.id === semesterId ? { ...x, subjects: [...x.subjects, subject] } : x,
            ),
          },
        }));
        return subject;
      },
      updateCgpaSubject: (semesterId, subjectId, patch) =>
        set((s) => ({
          cgpa: {
            ...s.cgpa,
            semesters: s.cgpa.semesters.map((x) =>
              x.id === semesterId
                ? {
                    ...x,
                    subjects: x.subjects.map((sub) =>
                      sub.id === subjectId ? { ...sub, ...patch } : sub,
                    ),
                  }
                : x,
            ),
          },
        })),
      deleteCgpaSubject: (semesterId, subjectId) =>
        set((s) => ({
          cgpa: {
            ...s.cgpa,
            semesters: s.cgpa.semesters.map((x) =>
              x.id === semesterId
                ? { ...x, subjects: x.subjects.filter((sub) => sub.id !== subjectId) }
                : x,
            ),
          },
        })),

      addCodingProblem: (partial) => {
        const problem: CodingProblem = {
          id: newId(),
          title: partial.title,
          platform: partial.platform ?? "leetcode",
          difficulty: partial.difficulty ?? "medium",
          tags: partial.tags ?? [],
          url: partial.url ?? "",
          solvedAt: partial.solvedAt ?? Date.now(),
          notes: partial.notes ?? "",
          timeComplexity: partial.timeComplexity ?? "",
          spaceComplexity: partial.spaceComplexity ?? "",
        };
        set((s) => ({
          coding: { ...s.coding, problems: [problem, ...s.coding.problems] },
        }));
        return problem;
      },
      updateCodingProblem: (id, patch) =>
        set((s) => ({
          coding: {
            ...s.coding,
            problems: s.coding.problems.map((p) => (p.id === id ? { ...p, ...patch } : p)),
          },
        })),
      deleteCodingProblem: (id) =>
        set((s) => ({
          coding: { ...s.coding, problems: s.coding.problems.filter((p) => p.id !== id) },
        })),
      setCodeRating: (rating) =>
        set((s) => {
          const point: RatingPoint = { at: Date.now(), rating };
          return {
            coding: {
              ...s.coding,
              rating,
              maxRating: Math.max(s.coding.maxRating, rating),
              ratingHistory: [...s.coding.ratingHistory, point],
            },
          };
        }),

      addJobApplication: (partial) => {
        const app: JobApplication = {
          id: newId(),
          company: partial.company,
          role: partial.role ?? "",
          location: partial.location ?? "",
          status: partial.status ?? "saved",
          appliedAt: partial.appliedAt ?? Date.now(),
          deadline: partial.deadline ?? null,
          referral: partial.referral ?? "",
          link: partial.link ?? "",
          salary: partial.salary ?? "",
          notes: partial.notes ?? "",
          rounds: partial.rounds ?? [],
        };
        set((s) => ({
          career: { ...s.career, applications: [app, ...s.career.applications] },
        }));
        return app;
      },
      updateJobApplication: (id, patch) =>
        set((s) => ({
          career: {
            ...s.career,
            applications: s.career.applications.map((a) => (a.id === id ? { ...a, ...patch } : a)),
          },
        })),
      deleteJobApplication: (id) =>
        set((s) => ({
          career: {
            ...s.career,
            applications: s.career.applications.filter((a) => a.id !== id),
          },
        })),
      addInterviewRound: (applicationId, partial) => {
        const round: InterviewRound = {
          id: newId(),
          name: partial.name ?? "Interview",
          date: partial.date ?? null,
          type: partial.type ?? "virtual",
          outcome: partial.outcome ?? "pending",
          notes: partial.notes ?? "",
        };
        set((s) => ({
          career: {
            ...s.career,
            applications: s.career.applications.map((a) =>
              a.id === applicationId ? { ...a, rounds: [...a.rounds, round] } : a,
            ),
          },
        }));
        return round;
      },
      updateInterviewRound: (applicationId, roundId, patch) =>
        set((s) => ({
          career: {
            ...s.career,
            applications: s.career.applications.map((a) =>
              a.id === applicationId
                ? {
                    ...a,
                    rounds: a.rounds.map((r) => (r.id === roundId ? { ...r, ...patch } : r)),
                  }
                : a,
            ),
          },
        })),
      deleteInterviewRound: (applicationId, roundId) =>
        set((s) => ({
          career: {
            ...s.career,
            applications: s.career.applications.map((a) =>
              a.id === applicationId
                ? { ...a, rounds: a.rounds.filter((r) => r.id !== roundId) }
                : a,
            ),
          },
        })),

      addTransaction: (partial) => {
        const existing = get().expenses.transactions;
        const minPos = existing.reduce((m, t) => Math.min(m, t.position ?? 0), 0);
        const now = Date.now();
        const tx: Transaction = {
          id: newId(),
          title: partial.title,
          description: partial.description ?? "",
          amount: partial.amount,
          type: partial.type,
          tags: partial.tags ?? [],
          at: partial.at ?? now,
          position: partial.position ?? minPos - 1,
          updatedAt: now,
        };
        set((s) => ({
          expenses: {
            ...s.expenses,
            transactions: [tx, ...s.expenses.transactions],
            customTags: mergeTags(s.expenses.customTags, tx.tags),
          },
        }));
        return tx;
      },
      updateTransaction: (id, patch) =>
        set((s) => ({
          expenses: {
            ...s.expenses,
            transactions: s.expenses.transactions.map((t) =>
              t.id === id ? { ...t, ...patch, updatedAt: Date.now() } : t,
            ),
            customTags: patch.tags
              ? mergeTags(s.expenses.customTags, patch.tags)
              : s.expenses.customTags,
          },
        })),
      setTransactionOrder: (ids) =>
        set((s) => ({
          expenses: {
            ...s.expenses,
            transactions: applyOrder(s.expenses.transactions, ids),
          },
        })),
      deleteTransaction: (id) =>
        set((s) => ({
          expenses: {
            ...s.expenses,
            transactions: s.expenses.transactions.filter((t) => t.id !== id),
          },
        })),
      setMonthlyExpenseBudget: (amount) =>
        set((s) => ({
          expenses: {
            ...s.expenses,
            monthlyBudget: Number.isFinite(amount) ? Math.max(0, amount) : 0,
          },
        })),
      rememberExpenseTags: (tags) =>
        set((s) => ({
          expenses: { ...s.expenses, customTags: mergeTags(s.expenses.customTags, tags) },
        })),

      setWidgets: (layout) => set({ widgets: normalizeWidgetLayout(layout) }),
      toggleWidget: (id, visible) =>
        set((s) => ({
          widgets: setWidgetVisible(s.widgets, id, visible ?? !isVisible(s.widgets, id)),
        })),
      resizeWidget: (id) =>
        set((s) => ({
          widgets: setWidgetSize(s.widgets, id, nextWidgetSize(id, sizeOf(s.widgets, id))),
        })),
      reorderWidgets: (orderedIds) =>
        set((s) => ({ widgets: applyWidgetOrder(s.widgets, orderedIds) })),
      moveWidgetTo: (id, index) => set((s) => ({ widgets: moveWidget(s.widgets, id, index) })),
      resetWidgets: () => set({ widgets: resetWidgetLayout() }),

      pushNotification: (input) => {
        const state = get();
        const existing = state.notifications?.items ?? [];
        if (input.sourceId && existing.some((i) => i.sourceId === input.sourceId)) {
          return null;
        }
        const item: NotificationItem = {
          id: newId(),
          createdAt: Date.now(),
          read: false,
          delivered: false,
          origin: "rule",
          ...input,
        };
        set((s) => ({
          notifications: {
            ...s.notifications,
            items: [item, ...(s.notifications?.items ?? [])].slice(0, HISTORY_LIMIT),
          },
        }));
        return item;
      },
      markNotificationRead: (id, read = true) =>
        set((s) => ({
          notifications: {
            ...s.notifications,
            items: (s.notifications?.items ?? []).map((i) => (i.id === id ? { ...i, read } : i)),
          },
        })),
      markAllNotificationsRead: () =>
        set((s) => ({
          notifications: {
            ...s.notifications,
            items: (s.notifications?.items ?? []).map((i) => ({ ...i, read: true })),
          },
        })),
      deleteNotification: (id) =>
        set((s) => ({
          notifications: {
            ...s.notifications,
            items: (s.notifications?.items ?? []).filter((i) => i.id !== id),
          },
        })),
      clearNotifications: () => set((s) => ({ notifications: { ...s.notifications, items: [] } })),
      updateNotificationSettings: (patch) =>
        set((s) => ({
          notifications: {
            ...s.notifications,
            settings: { ...s.notifications.settings, ...patch },
          },
        })),
      setNotificationCategory: (key, patch) =>
        set((s) => ({
          notifications: {
            ...s.notifications,
            settings: {
              ...s.notifications.settings,
              categories: {
                ...s.notifications.settings.categories,
                [key]: { ...s.notifications.settings.categories?.[key], ...patch },
              },
            },
          },
        })),
      scheduleNotification: (input) => {
        const entry: ScheduledNotification = {
          id: newId(),
          status: "pending",
          origin: "rule",
          ...input,
        };
        set((s) => ({
          notifications: {
            ...s.notifications,
            scheduled: [...(s.notifications?.scheduled ?? []), entry],
          },
        }));
        return entry;
      },
      cancelScheduled: (id) =>
        set((s) => ({
          notifications: {
            ...s.notifications,
            scheduled: (s.notifications?.scheduled ?? []).map((e) =>
              e.id === id ? { ...e, status: "cancelled" as const } : e,
            ),
          },
        })),

      exportJSON: () => JSON.stringify(toAppData(get()), null, 2),
      importJSON: (input) => {
        try {
          const parsed: unknown = JSON.parse(input);
          // Untrusted file input: reject anything that does not look like a
          // SkillSync export BEFORE touching the store. Without this guard a
          // random JSON object would migrate into seed data and silently wipe
          // the user's workspace with a "success" message.
          if (
            !parsed ||
            typeof parsed !== "object" ||
            typeof (parsed as Record<string, unknown>).schemaVersion !== "number"
          ) {
            return { ok: false, error: "Not a SkillSync export (missing schema version)." };
          }
          const migrated = migrate(parsed);
          const valid = AppDataSchema.parse(migrated);
          const previous = { ...toAppData(get()), demoMode: get().demoMode };
          set({ ...valid, demoMode: false });
          if (!isWorkspaceSaved()) {
            // Nothing reached the disk: go back rather than show a workspace
            // that would be gone after a reload.
            set(previous);
            return {
              ok: false,
              error:
                getStorageStatus().problem === "full"
                  ? "There is not enough browser storage for this workspace. Nothing was changed."
                  : "Saving is currently paused or blocked on this device. Nothing was changed.",
            };
          }
          clearDemoSnapshot();
          return { ok: true };
        } catch (e) {
          return { ok: false, error: errorMessage(e, "Invalid file") };
        }
      },
      resetAll: () => {
        clearDemoSnapshot();
        set({ ...createInitialData(), demoMode: false });
        // A wipe must not leave the previous workspace's "backed up" badge
        // behind. Saved copies in the vault and any files stay untouched, so a
        // reset can still be undone by restoring a backup.
        setLastBackupMeta(null);
      },

      loadDemoWorkspace: () => {
        // Already in the demo: a second snapshot would replace the real
        // workspace with the demo persona.
        if (get().demoMode) return true;
        // No snapshot, no demo — the real workspace would be overwritten.
        if (!isWorkspaceSaved() || !saveDemoSnapshot(toAppData(get()))) return false;
        set({ ...createDemoData(), demoMode: true });
        return true;
      },
      exitDemoWorkspace: () => {
        const snapshot = readDemoSnapshot();
        if (!snapshot) {
          // Unreadable is not worthless: keep the original where the user can
          // still download it.
          const raw = readDemoSnapshotText();
          if (raw === null || keepOriginal(raw, "corrupt")) clearDemoSnapshot();
          set({ demoMode: false });
          return false;
        }
        set({ ...snapshot, demoMode: false });
        // Drop the snapshot only once the workspace is really back on disk. If
        // it did not fit next to the snapshot, let it take the snapshot's place.
        const fits = isWorkspaceSaved();
        clearDemoSnapshot();
        if (!fits) {
          set({});
          if (!isWorkspaceSaved()) saveDemoSnapshot(snapshot);
        }
        return true;
      },
      recoverFromDemo: () => {
        if (get().demoMode) return false;
        if (!readDemoSnapshot()) return false;
        return get().exitDemoWorkspace();
      },
    }),
    {
      name: STORAGE_KEY,
      version: CURRENT_SCHEMA_VERSION,
      storage:
        // No storage during SSR — persist skips hydration when this is undefined.
        typeof window !== "undefined"
          ? workspaceStorage
          : (undefined as unknown as PersistStorage<AppData>),
      // Only persist plain data fields — never the action functions.
      partialize: toAppData,
      onRehydrateStorage: () => (state) => {
        state?.markHydrated();
      },
    },
  ),
);

/**
 * Take over what another tab saved. Without this each tab keeps writing its own
 * full copy of the workspace and silently erases the other's changes.
 */
export function adoptOtherTabChanges(): void {
  const data = readOtherTabChange(STORAGE_KEY);
  if (!data) return;
  withoutSaving(() =>
    // The snapshot exists exactly while some tab is showing the demo.
    useAppStore.setState({ ...data, demoMode: readDemoSnapshotText() !== null }),
  );
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key === STORAGE_KEY) adoptOtherTabChanges();
  });
  // Frozen and back/forward-cached pages miss storage events, so look again
  // before the user can edit anything.
  window.addEventListener("pageshow", adoptOtherTabChanges);
  window.addEventListener("focus", adoptOtherTabChanges);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") adoptOtherTabChanges();
  });
}

export function useHydrated() {
  return useAppStore((s) => s._hydrated);
}
