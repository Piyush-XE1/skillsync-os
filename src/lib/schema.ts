import { z } from "zod";
import { NotificationsStateSchema, createDefaultNotifications } from "./notifications/types";
import { DEFAULT_SOUND_VOLUME } from "./sound";
import { defaultWidgetLayout } from "./widgets";

export const CURRENT_SCHEMA_VERSION = 19;

export const ChecklistItemSchema = z.object({
  id: z.string(),
  title: z.string(),
  done: z.boolean().default(false),
  createdAt: z.number(),
});

export const ResourceSchema = z.object({
  id: z.string(),
  label: z.string(),
  url: z.string(),
});

export const SubtopicSchema = z.object({
  id: z.string(),
  title: z.string(),
  done: z.boolean().default(false),
  notes: z.string().default(""),
  resources: z.array(ResourceSchema).default([]),
  checklist: z.array(ChecklistItemSchema).default([]),
  createdAt: z.number(),
});

export const TopicSchema = z.object({
  id: z.string(),
  title: z.string(),
  done: z.boolean().default(false),
  notes: z.string().default(""),
  resources: z.array(ResourceSchema).default([]),
  subtopics: z.array(SubtopicSchema).default([]),
  checklist: z.array(ChecklistItemSchema).default([]),
  createdAt: z.number(),
  /** When the topic first reached 100% — powers activity history. */
  completedAt: z.number().nullable().default(null),
});

export const PhaseSchema = z.object({
  id: z.string(),
  title: z.string(),
  topics: z.array(TopicSchema).default([]),
  createdAt: z.number(),
});

export const RoadmapSchema = z.object({
  id: z.string(),
  title: z.string(),
  subtitle: z.string().default(""),
  color: z.string().default("#7c3aed"),
  phases: z.array(PhaseSchema).default([]),
  createdAt: z.number(),
});

export const NoteSchema = z.object({
  id: z.string(),
  title: z.string(),
  body: z.string().default(""),
  tags: z.array(z.string()).default([]),
  pinned: z.boolean().default(false),
  /** Lightweight collection name; existing notes migrate into General. */
  notebook: z.string().default("General"),
  /** Archived notes remain fully local and searchable without crowding the desk. */
  archived: z.boolean().default(false),
  linkedTo: z
    .object({ type: z.enum(["topic", "subtopic", "project"]), id: z.string() })
    .nullable()
    .default(null),
  createdAt: z.number(),
  updatedAt: z.number(),
});

export const ProjectTaskSchema = z.object({
  id: z.string(),
  title: z.string(),
  done: z.boolean().default(false),
});

export const ProjectSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().default(""),
  status: z.enum(["planning", "active", "done"]).default("planning"),
  progress: z.number().min(0).max(100).default(0),
  deadline: z.string().nullable().default(null),
  techStack: z.array(z.string()).default([]),
  tasks: z.array(ProjectTaskSchema).default([]),
  notes: z.string().default(""),
  githubUrl: z.string().default(""),
  createdAt: z.number(),
});

/**
 * A private entry in the social-learning journal.
 *
 * Only `name` is required. Every reflection field is optional and is omitted
 * (rather than stored as an empty string) when the user leaves it blank, so a
 * card never has to guess which sections are "empty".
 */
export const PersonSchema = z.object({
  id: z.string(),
  name: z.string().min(1),
  howMet: z.string().min(1).optional(),
  liked: z.string().min(1).optional(),
  disliked: z.string().min(1).optional(),
  learned: z.string().min(1).optional(),
  talkedAbout: z.string().min(1).optional(),
  locationContext: z.string().min(1).optional(),
  /** ISO calendar date, or omitted when the user did not record one. */
  dateMet: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  followUp: z.string().min(1).optional(),
  tags: z.array(z.string()).default([]),
  createdAt: z.number(),
  updatedAt: z.number(),
});

export const PlannerPriority = z.enum(["low", "medium", "high"]);

export const PlannerTaskSchema = z.object({
  id: z.string(),
  title: z.string(),
  date: z.string(),
  time: z.string().default(""),
  done: z.boolean().default(false),
  /** Task priority drives the smart "Today" queue on the dashboard. */
  priority: PlannerPriority.default("medium"),
  /** When the task was checked off — powers activity history. */
  doneAt: z.number().nullable().default(null),
  createdAt: z.number(),
});

export const HabitSchema = z.object({
  id: z.string(),
  title: z.string(),
  /** Historical storage key; values are now semantic line-icon identifiers. */
  emoji: z.string().default("sparkles"),
  createdAt: z.number(),
  startDate: z.string().nullable().default(null),
});

export const HabitLogSchema = z.object({
  habitId: z.string(),
  date: z.string(),
  /** A freeze protects a missed day; it counts for streaks, but remains distinguishable. */
  kind: z.enum(["check-in", "freeze"]).optional(),
  /** Actual day the freeze was applied, used for the 14-day cooldown. */
  freezeUsedAt: z.string().optional(),
});

/**
 * An aim the user is working on — "Gym", "No junk food", "Good at academics".
 *
 * Deliberately inert: a goal has no points, no level and no completion state.
 * It is a statement of intent that stays visible on the dashboard, because the
 * only reward worth having is the change itself.
 */
export const GoalSchema = z.object({
  id: z.string(),
  title: z.string(),
  /** Historical storage key; values are now semantic line-icon identifiers. */
  emoji: z.string().default("target"),
  /** Optional line: why it matters, or the rule you keep for it. */
  note: z.string().default(""),
  createdAt: z.number(),
});

/* ------------------------------------------------------------------ *
 * Personal monograph — identity, quotations, perspective and time
 * ------------------------------------------------------------------ */

export const QuoteFilterPreferenceSchema = z.enum(["stoic", "custom", "mixed"]);

export const CustomQuoteSchema = z.object({
  id: z.string(),
  quote: z.string(),
  author: z.string().default("Me"),
  createdAt: z.number(),
  updatedAt: z.number(),
});

export const ArchetypeSubTenetSchema = z.object({
  id: z.string(),
  text: z.string(),
});

export const ArchetypeTraitSchema = z.object({
  id: z.string(),
  text: z.string(),
  category: z.string().default(""),
  notes: z.string().default(""),
  subTenets: z.array(ArchetypeSubTenetSchema).default([]),
  createdAt: z.number(),
  updatedAt: z.number(),
  sortOrder: z.number().int().default(0),
  lastReflectedAt: z.number().nullable().default(null),
  reflectionCount: z.number().int().nonnegative().default(0),
});

export const AntiSelfEntrySchema = z.object({
  id: z.string(),
  text: z.string(),
  notes: z.string().default(""),
  createdAt: z.number(),
  updatedAt: z.number(),
  sortOrder: z.number().int().default(0),
});

export const StopwatchRunSchema = z.object({
  id: z.string(),
  durationMs: z.number().nonnegative(),
  endedAt: z.number(),
  note: z.string().default(""),
});

export const StopwatchSchema = z.object({
  id: z.string(),
  title: z.string(),
  icon: z.string().default("Timer"),
  createdAt: z.number(),
  status: z.enum(["idle", "running", "paused"]).default("idle"),
  /** Epoch ms at the beginning of the active segment; null unless running. */
  startedAt: z.number().nullable().default(null),
  /** Completed active segments in the current, unfinished run. */
  accumulatedMs: z.number().nonnegative().default(0),
  history: z.array(StopwatchRunSchema).default([]),
});

export const ProfileSchema = z.object({
  name: z.string().default("Learner"),
  avatar: z.string().default(""),
});

export const MODULE_KEYS = [
  "expenses",
  "focus",
  "cgpa",
  "coding",
  "career",
  "habits",
  "notes",
  "roadmaps",
  "projects",
  "planner",
] as const;

export type ModuleKey = (typeof MODULE_KEYS)[number];

export const ModuleFlagsSchema = z.object({
  expenses: z.boolean().default(false),
  focus: z.boolean().default(true),
  cgpa: z.boolean().default(true),
  coding: z.boolean().default(true),
  career: z.boolean().default(true),
  habits: z.boolean().default(true),
  notes: z.boolean().default(true),
  roadmaps: z.boolean().default(true),
  projects: z.boolean().default(true),
  planner: z.boolean().default(true),
});

export const GraphicsQualitySchema = z.enum(["automatic", "high-fidelity", "battery-saver"]);

export const PreferencesSchema = z.object({
  notifications: z.boolean().default(true),
  developerMode: z.boolean().default(false),
  modules: ModuleFlagsSchema.default({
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
  }),
  moduleOrder: z
    .array(
      z.enum([
        "expenses",
        "focus",
        "cgpa",
        "coding",
        "career",
        "habits",
        "notes",
        "roadmaps",
        "projects",
        "planner",
      ]),
    )
    .optional(),
  /** First-run launch experience and focus selection are completed independently. */
  hasCompletedFirstLaunch: z.boolean().default(false),
  onboardingCompleted: z.boolean().default(false),
  /** Controls restrained motion and rendering cost. */
  graphicsQuality: GraphicsQualitySchema.default("automatic"),
  /** Light unless the user chooses otherwise; "system" follows the phone. */
  appearance: z.enum(["light", "dark", "system"]).default("light"),
  /**
   * Deprecated appearance fields retained only so historical backups remain
   * readable. They no longer alter the interface; `appearance` picks the theme.
   */
  background: z.enum(["aurora", "light", "atelier"]).default("atelier"),
  accent: z.string().default("#C29F62"),
  /** Tactile feedback on supported devices. */
  haptics: z.boolean().default(true),
  hapticIntensity: z.enum(["light", "standard", "strong"]).default("standard"),
  /** Synthesised UI audio (see `@/lib/sound`). Off = completely silent. */
  sound: z.boolean().default(true),
  /** Master volume for the UI cues, 0..1. */
  soundVolume: z.number().min(0).max(1).default(DEFAULT_SOUND_VOLUME),
});

/* ------------------------------------------------------------------ *
 * Dashboard widgets
 * ------------------------------------------------------------------ */

/**
 * A widget slot on the dashboard. The id is validated against the catalogue at
 * the edge (`normalizeWidgetLayout`) rather than by the schema, so a widget
 * retired in a future release simply disappears from old workspaces instead of
 * failing the whole parse.
 */
export const WidgetPlacementSchema = z.object({
  id: z.string(),
  size: z.enum(["tile", "wide", "full"]).default("tile"),
  visible: z.boolean().default(true),
});

export const TransactionSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().default(""),
  amount: z.number(),
  type: z.enum(["credit", "debit"]),
  tags: z.array(z.string()).default([]),
  /** Timestamp of the expense date. */
  at: z.number(),
  /** Manual ordering: ascending, lower shows first. */
  position: z.number().default(0),
  updatedAt: z.number().default(0),
});

export const ExpensesSchema = z.object({
  transactions: z.array(TransactionSchema).default([]),
  /** User-set monthly spending limit; zero means no budget has been configured. */
  monthlyBudget: z.number().min(0).default(0),
  /**
   * Custom tags created while logging expenses. Tags themselves stay on their
   * transactions — this is only the reusable palette offered by the pickers.
   */
  customTags: z.array(z.string()).default([]),
});

/* ------------------------------------------------------------------ *
 * Focus (Pomodoro) module
 * ------------------------------------------------------------------ */

export const FocusMode = z.enum(["focus", "break"]);

export const FocusSessionSchema = z.object({
  id: z.string(),
  /** Epoch ms when the timer started. */
  startedAt: z.number(),
  /** Planned minutes of the session (not wall-clock time). */
  minutes: z.number().min(1),
  mode: FocusMode.default("focus"),
  /** Optional label of what the session was about. */
  task: z.string().default(""),
});

export function createDefaultFocusSettings() {
  return {
    workMin: 25,
    breakMin: 5,
    longBreakMin: 15,
    /** After how many focus sessions a long break is due. */
    longBreakEvery: 4,
    autoStartBreaks: false,
    autoStartFocus: false,
    sound: true,
  };
}

export const FocusSettingsSchema = z.object({
  workMin: z.number().min(1).max(180).default(25),
  breakMin: z.number().min(1).max(60).default(5),
  longBreakMin: z.number().min(1).max(60).default(15),
  longBreakEvery: z.number().min(2).max(8).default(4),
  autoStartBreaks: z.boolean().default(false),
  autoStartFocus: z.boolean().default(false),
  sound: z.boolean().default(true),
});

export const FocusSchema = z.object({
  sessions: z.array(FocusSessionSchema).default([]),
  settings: FocusSettingsSchema.default(() => createDefaultFocusSettings()),
});

/* ------------------------------------------------------------------ *
 * CGPA module
 * ------------------------------------------------------------------ */

export const GRADE_KEYS = ["O", "A+", "A", "B+", "B", "C", "P", "F"] as const;

export const CgpaSubjectSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** Course code, e.g. "CS-301". */
  code: z.string().default(""),
  credits: z.number().min(1).max(10).default(3),
  grade: z.enum(GRADE_KEYS).default("O"),
});

export const CgpaSemesterSchema = z.object({
  id: z.string(),
  number: z.number().int().min(1).max(8),
  subjects: z.array(CgpaSubjectSchema).default([]),
});

export const CgpaSchema = z.object({
  semesters: z.array(CgpaSemesterSchema).default([]),
});

/* ------------------------------------------------------------------ *
 * Coding / DSA Prep module
 * ------------------------------------------------------------------ */

export const CodingPlatform = z.enum([
  "leetcode",
  "codeforces",
  "codechef",
  "gfg",
  "hackerrank",
  "other",
]);

export const CodingDifficulty = z.enum(["easy", "medium", "hard"]);

export const CodingProblemSchema = z.object({
  id: z.string(),
  title: z.string(),
  platform: CodingPlatform.default("leetcode"),
  difficulty: CodingDifficulty.default("medium"),
  tags: z.array(z.string()).default([]),
  /** Optional problem URL. */
  url: z.string().default(""),
  /** Epoch ms when the problem was solved. */
  solvedAt: z.number(),
  /** Personal notes on the approach. */
  notes: z.string().default(""),
  timeComplexity: z.string().default(""),
  spaceComplexity: z.string().default(""),
});

export const RatingPointSchema = z.object({
  at: z.number(),
  rating: z.number(),
});

export const CodingSchema = z.object({
  problems: z.array(CodingProblemSchema).default([]),
  /** Current contest rating on the primary platform (optional). */
  rating: z.number().default(0),
  /** Best contest rating reached. */
  maxRating: z.number().default(0),
  /** Immutable contest rating history, newest last. */
  ratingHistory: z.array(RatingPointSchema).default([]),
});

/* ------------------------------------------------------------------ *
 * Career / Placement tracker module
 * ------------------------------------------------------------------ */

export const InterviewRoundType = z.enum(["phone", "virtual", "onsite", "takehome", "assignment"]);

export const InterviewRoundOutcome = z.enum(["pending", "cleared", "rejected"]);

export const InterviewRoundSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** Epoch ms for the round, or null until scheduled. */
  date: z.number().nullable().default(null),
  type: InterviewRoundType.default("virtual"),
  outcome: InterviewRoundOutcome.default("pending"),
  notes: z.string().default(""),
});

export const JobStatus = z.enum([
  "saved",
  "applied",
  "referral",
  "oa",
  "interview",
  "offer",
  "rejected",
]);

export const JobApplicationSchema = z.object({
  id: z.string(),
  company: z.string(),
  role: z.string().default(""),
  location: z.string().default(""),
  status: JobStatus.default("saved"),
  /** Epoch ms when the application first went out. */
  appliedAt: z.number(),
  /** Optional application deadline (epoch ms), or null. */
  deadline: z.number().nullable().default(null),
  referral: z.string().default(""),
  link: z.string().default(""),
  salary: z.string().default(""),
  notes: z.string().default(""),
  rounds: z.array(InterviewRoundSchema).default([]),
});

export const CareerSchema = z.object({
  applications: z.array(JobApplicationSchema).default([]),
});

export const AppDataSchema = z.object({
  schemaVersion: z.number(),
  roadmaps: z.array(RoadmapSchema).default([]),
  notes: z.array(NoteSchema).default([]),
  projects: z.array(ProjectSchema).default([]),
  /** Local-only private journal — never shared or sent off-device. */
  people: z.array(PersonSchema).default([]),
  planner: z.array(PlannerTaskSchema).default([]),
  habits: z.array(HabitSchema).default([]),
  habitLogs: z.array(HabitLogSchema).default([]),
  /** The highlighted aims shown in the wider workspace. */
  goals: z.array(GoalSchema).default([]),
  /** Private, local-only editorial Home data. */
  archetypeTraits: z.array(ArchetypeTraitSchema).default([]),
  customQuotes: z.array(CustomQuoteSchema).default([]),
  quoteFilterPreference: QuoteFilterPreferenceSchema.default("stoic"),
  selectedCustomQuoteId: z.string().nullable().default(null),
  antiSelfEntries: z.array(AntiSelfEntrySchema).default([]),
  birthDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .default(null),
  ageDisplayUnit: z.enum(["weeks", "days"]).default("weeks"),
  stopwatches: z.array(StopwatchSchema).default([]),
  stopwatchEnabled: z.boolean().default(false),
  profile: ProfileSchema.default({ name: "Learner", avatar: "" }),
  preferences: PreferencesSchema.default({
    notifications: true,
    developerMode: false,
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
    },
    hasCompletedFirstLaunch: false,
    onboardingCompleted: false,
    graphicsQuality: "automatic",
    appearance: "light",
    background: "atelier",
    accent: "#C29F62",
    haptics: true,
    hapticIntensity: "standard",
    sound: true,
    soundVolume: DEFAULT_SOUND_VOLUME,
  }),
  widgets: z.array(WidgetPlacementSchema).default(() => defaultWidgetLayout()),
  expenses: ExpensesSchema.default({ transactions: [], monthlyBudget: 0, customTags: [] }),
  focus: FocusSchema.default({ sessions: [], settings: createDefaultFocusSettings() }),
  cgpa: CgpaSchema.default({ semesters: [] }),
  notifications: NotificationsStateSchema.default(() => createDefaultNotifications()),
  coding: CodingSchema.default({ problems: [], rating: 0, maxRating: 0, ratingHistory: [] }),
  career: CareerSchema.default({ applications: [] }),
});

export type ChecklistItem = z.infer<typeof ChecklistItemSchema>;
export type Resource = z.infer<typeof ResourceSchema>;
export type Subtopic = z.infer<typeof SubtopicSchema>;
export type Topic = z.infer<typeof TopicSchema>;
export type Phase = z.infer<typeof PhaseSchema>;
export type Roadmap = z.infer<typeof RoadmapSchema>;
export type Note = z.infer<typeof NoteSchema>;
export type Project = z.infer<typeof ProjectSchema>;
export type ProjectTask = z.infer<typeof ProjectTaskSchema>;
export type Person = z.infer<typeof PersonSchema>;
export type PlannerTask = z.infer<typeof PlannerTaskSchema>;
export type PlannerPriority = z.infer<typeof PlannerPriority>;
export type Habit = z.infer<typeof HabitSchema>;
export type HabitLog = z.infer<typeof HabitLogSchema>;
export type Goal = z.infer<typeof GoalSchema>;
export type QuoteFilterPreference = z.infer<typeof QuoteFilterPreferenceSchema>;
export type CustomQuote = z.infer<typeof CustomQuoteSchema>;
export type ArchetypeSubTenet = z.infer<typeof ArchetypeSubTenetSchema>;
export type ArchetypeTrait = z.infer<typeof ArchetypeTraitSchema>;
export type AntiSelfEntry = z.infer<typeof AntiSelfEntrySchema>;
export type StopwatchRun = z.infer<typeof StopwatchRunSchema>;
export type Stopwatch = z.infer<typeof StopwatchSchema>;
export type Profile = z.infer<typeof ProfileSchema>;
export type ModuleFlags = z.infer<typeof ModuleFlagsSchema>;
export type GraphicsQuality = z.infer<typeof GraphicsQualitySchema>;
export type Preferences = z.infer<typeof PreferencesSchema>;
export type Transaction = z.infer<typeof TransactionSchema>;
export type Expenses = z.infer<typeof ExpensesSchema>;
export type FocusSession = z.infer<typeof FocusSessionSchema>;
export type FocusSettings = z.infer<typeof FocusSettingsSchema>;
export type CgpaSubject = z.infer<typeof CgpaSubjectSchema>;
export type CgpaSemester = z.infer<typeof CgpaSemesterSchema>;
export type CodingPlatform = z.infer<typeof CodingPlatform>;
export type CodingDifficulty = z.infer<typeof CodingDifficulty>;
export type CodingProblem = z.infer<typeof CodingProblemSchema>;
export type Coding = z.infer<typeof CodingSchema>;
export type RatingPoint = z.infer<typeof RatingPointSchema>;
export type InterviewRound = z.infer<typeof InterviewRoundSchema>;
export type JobStatus = z.infer<typeof JobStatus>;
export type JobApplication = z.infer<typeof JobApplicationSchema>;
export type Career = z.infer<typeof CareerSchema>;
export type WidgetPlacement = z.infer<typeof WidgetPlacementSchema>;
export type AppData = z.infer<typeof AppDataSchema>;
