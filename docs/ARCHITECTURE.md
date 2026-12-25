# SkillSync OS — Architecture

> How a local-first personal-growth OS is designed, persisted, migrated and
> shipped. Written for maintainers, interviewers and curious engineers.

## 1. Design goals

1. **Offline-first.** The product works with zero network access; the browser
   app and the Android APK share one codebase and one data model.
2. **Data is the product.** Every record is validated at the boundary —
   nothing malformed ever reaches a component.
3. **Upgrades never lose data.** The persisted schema is versioned (v1 → v12)
   and migrated automatically, with field-level salvage when corruption is
   found.
4. **Aim, don't score.** The product deliberately ships _no_ points, levels or
   badges. What it does measure — focus sessions, habit streaks, activity
   heatmaps — is derived from the same event-like records, nothing tracked
   twice, and always presented as information rather than reward.

## 2. Layers

```
┌────────────────────────────────────────────────────────────┐
│  Routes (src/routes/*.tsx)                                 │
│  TanStack Router file-based routes. UI only — no business  │
│  logic. Routes read state and call typed store actions.    │
├────────────────────────────────────────────────────────────┤
│  Store (src/store/useAppStore.ts)                          │
│  zustand + persist. One typed action per mutation; actions │
│  own cascade rules (topic → subtopic → checklist) and the  │
│  completion stamps the analytics derive from.              │
├────────────────────────────────────────────────────────────┤
│  Migrations (src/lib/migrations.ts)                        │
│  Pure functions v1→v12. Each migrator is additive. On      │
│  invalid input the engine salvages valid top-level fields  │
│  one by one instead of crashing or wiping.                 │
├────────────────────────────────────────────────────────────┤
│  Schema (src/lib/schema.ts)                                │
│  Zod schemas — the single source of truth for every        │
│  persisted record and for backup envelopes.                │
├────────────────────────────────────────────────────────────┤
│  Domain libs (src/lib/*)                                   │
│  Pure, unit-tested engines: progress, habit streaks,       │
│  CGPA math, focus stats, goals, search, quotes,            │
│  notifications, backup. No React, no DOM.                  │
└────────────────────────────────────────────────────────────┘
```

## 3. Persistence & migrations

- The zustand store persists to `localStorage` under `skillsync:data:v1`
  (stable key) with `partialize` stripping every function — only plain data
  survives.
- `schemaVersion` lives **inside** the payload. Zustand's persist `version`
  bumps alongside it, so a stored v6 payload is routed through the migration
  chain and emerges as valid v12 data.
- Migrations are **additive**: new domains (Focus, CGPA, Coding, Career) start empty
  with safe defaults; existing records are enriched (e.g. planner tasks gain
  `priority`, topics gain `completedAt`).
- If the full parse fails, `migrate()` keeps every valid record and drops only
  the broken ones (`src/lib/salvage.ts`).
- All reads and writes go through `src/lib/workspace-storage.ts`. It validates
  on every load, copies an original it could not fully read to
  `skillsync:recovery:*` before anything overwrites it, and reports failed
  saves to `DataSafetyNotice` instead of throwing.
- Open tabs adopt each other's saves through `storage` events, so one tab never
  writes a stale copy over another's changes.

## 4. Aims & goals (the anti-gamification decision)

The reward system — XP, levels, badges, trophies, unlock notifications — was
**removed in v11**, not hidden behind a flag. It punished the wrong thing:
people tuned their behaviour to the meter instead of the change they wanted.

- **The model is deliberately inert.** A `Goal` is `{ id, title, emoji, note,
createdAt }` (`src/lib/schema.ts`). There is no completion state, no
  counter, no score to farm and therefore nothing that can silently break in
  a migration. `src/lib/goals.ts` owns the pure helpers and the quick-add
  preset catalogue (Gym, No junk food, Good at academics, No fap, …).
- **It is highly visible.** The `goals` widget is first in
  `WIDGET_DEFINITIONS`, defaults to the widest size, and is lifted to the top
  slot of an existing dashboard by the v10→v11 migrator. When the list is
  empty the panel offers one-tap presets, so declaring an aim takes one tap.
- **Discipline signals that stayed** are the honest ones: per-habit streaks
  (computed from the log list, never stored as a counter), focus session
  minutes and the activity heatmap. They are reported, never rewarded.
- **How the removal was handled.** The migrator drops the `stats` block
  (xp/level/streak/lastActive/totalXp/achievements) and retires the
  `achievements` notification category — its setting, history and queue — so
  a strict schema parse can never reject an old workspace. Existing
  workspaces start with an empty aims list; starter aims are seeded for
  brand-new ones only.

## 5. Derived analytics

No analytics event is stored twice. Charts derive from source records:

- **Activity heatmap** — habit logs ×2, focus sessions, planner `doneAt`,
  topic `completedAt` (timestamps added in v7).
- **Learning velocity** — `completedAt` deltas between rolling 7-day windows.
- **Habit consistency** — per-habit check-in grids + current/best streaks
  computed from the log list.

## 6. Notifications

The rule engine (`src/lib/notifications/engine.ts`) generates due candidates
from workspace state (habits, planner, backup age, weekly summary). Delivery
adapts to the platform:

- **Android (Capacitor)** — native local notifications via the bridge.
- **Browser** — service worker + Web Notifications.
- Everywhere — in-app notification history with read/unread state.

## 7. Android (Capacitor)

`scripts/build-mobile.mjs` produces a `www/` bundle; `cap sync` updates the
Android project; Gradle assembles debug/release APKs. Native back
navigation, haptics and notifications flow through
`src/lib/native/bridge.ts`, with web fallbacks everywhere.

### 7.1 Home screen widgets

Home screen widgets render outside the WebView, so they cannot read
`localStorage`. The app therefore pushes a compact snapshot of the workspace
(`src/lib/home-widgets.ts` → `buildWidgetSnapshot`) through the native bridge
after every change; `WidgetStore` caches it in SharedPreferences and
`WidgetRender` paints thirteen `RemoteViews` layouts from it. Widgets are drawn by
`AppWidgetProvider` subclasses registered in the manifest — no Glance, no extra
dependency.

Taps travel back the other way. A habit row, task row, spend chip or capture
sheet applies its change to the cached snapshot immediately, appends an item to a native action queue, and the
web app drains that queue on its next resume (`useHomeWidgets` →
`planWidgetActions`), so the workspace and the widgets converge. The midnight
alarm in `WidgetScheduler` keeps "today" honest. Full detail:
[docs/HOME_WIDGETS.md](HOME_WIDGETS.md).

## 8. Quality gates

- `npm run typecheck` — strict TypeScript, zero `any` leaks in the domain.
- `npm run lint` — eslint + prettier.
- `npm run test` — 388 Vitest tests across 47 suites: pure Node for libs, jsdom
  for the store, drag-sort/keyboard interaction and route render smoke tests.
- CI (GitHub Actions) runs all three plus a production build on every PR.

## 9. Design system

A light theme and an optional near-black dark one, with one colour per area of the app. For each
`[data-area="…"]`, `styles.css` sets a bright `--area` (solid blocks, page tint)
and a deep `--deep` (text, icons and buttons on white; `--primary` is always
`var(--deep)`). Components using semantic tokens (`var(--primary)`,
`card-surface`, `gradient-primary`…) take the colours of whatever area they sit
in. The root route sets `data-area` from the URL (`areaForPath` in
`src/lib/areas.ts`); dashboard tiles, navigation items and search results set it
on themselves.

`block-solid` fills a surface with its area colour, `block-brand` with the brand
cobalt; both restate the text tokens, so children need no special casing. To add
an area, add one `[data-area]` rule; an unknown area gets the brand's pair.

**Themes:** `preferences.appearance` is `light` (default), `dark` or `system`;
`ThemeManager` resolves it to `data-theme` on `<html>`, and the init script does
the same before first paint. Dark swaps the page tokens and makes `--primary` the
bright `--area`. Solid blocks become dim tints and Home's header goes navy; the
launch cover stays cobalt, and previews of Android widgets opt out with
`data-preview`. Blocks restate every page token, so extend both versions together. "Match phone" asks Android (`getSystemTheme`), since the
WebView always reports light. Text on `--primary` must use
`text-primary-foreground`, never plain white.

**Start-up** is one continuous picture: the native splash (`splash_mark.xml`),
the window behind the WebView (`splash.xml`), `html.booting` and
`AppLaunchScreen` all show the same 96dp mark on the same cobalt. Change one and
change all four. `setStatusBar` (`src/lib/status-bar.ts`) then picks readable
status-bar icons, and `--safe-top` / `--safe-bottom` hold the bar sizes; use
those, not `env()`, which older Android WebViews report as zero.

**"Today"** in a component comes from `useToday()` / `useClock()`, never from
`todayISO()` during render: Android keeps the app open across midnight.

## 10. Interaction layer — widgets, drag-sort & sound

Three dependency-free primitives carry the "feels native" layer. None of them
add a runtime package, and all three are unit-tested beside their source.

- **Widget system** — the dashboard is a grid the user owns. `src/lib/widgets.ts`
  holds the pure model (a 20-widget catalog with id, title, default size and an
  optional module gate, plus `normalizeWidgetLayout`, `visibleWidgets` and
  `applyWidgetOrder`), `src/components/widgets/` renders it (`WidgetFrame`
  chrome, `tiles`/`panels`, `registry`, `WidgetGrid`, `WidgetCustomizer`) and the
  store exposes typed actions (`setWidgets`, `toggleWidget`, `resizeWidget`,
  `reorderWidgets`, `moveWidgetTo`, `resetWidgets`). Layout persists as
  `widgets: WidgetPlacement[]` (schema v12) — never as component state.
- **Drag & keyboard reorder** — `src/lib/drag-sort.ts` computes target slots from
  _measured_ item rects (variable heights, either axis) and `DragSortList.tsx`
  drives the gesture: pointer + long-press lift, transform-only movement,
  auto-scroll of the real scroll container, a settle transition on release, and
  a full keyboard path on the grip (Space to lift, arrows to move, Enter/Space
  to drop, Escape to cancel, Home/End to jump) with `aria-live` announcements.
  The expenses transaction list and the widget grid share it.
- **Sound** — `src/lib/sound.ts` is a tiny Web Audio synth (pentatonic palette
  through a master gain → lowpass) with semantic cues: `tap`, `select`,
  `toggle`, `open`/`close`, `lift`/`move`/`drop`, `success`, `complete`, `coin`,
  `trash`, `error`, `streak`, `chime`, `tick`. It mirrors `haptics.ts`: SSR-safe, never throws, unlock on first
  user gesture, per-cue cooldowns so rapid input can't machine-gun. Preferences
  (`sound`, `soundVolume`) persist in the schema and are editable in
  Profile → Sound design, where every cue can be previewed.

## 11. The "today" layer — dashboard telemetry

The dashboard hero (`src/components/dashboard/TodayHero.tsx`) is the first
surface a user meets after the brand opening, so it is fed by arithmetic rather
than decoration: `src/lib/today.ts` reduces the workspace to one summary —
habits checked today, deep-work minutes against a daily goal, problems solved
today and this week, planner load, the longest alive habit streak, plus a
trailing 7-day activity strip. The module is pure and takes an injected clock,
so every number the hero shows is unit-tested without a DOM. The live clock is
isolated in its own component so a ticking second never re-renders the panel.

## 12. Demo workspace & project showcase

`/showcase` is the project dossier: feature highlights, the five-layer
architecture, engineering decisions, live metrics pulled from the repo itself,
and a one-tap demo.

- **Deterministic persona** — `src/lib/demo.ts` builds a complete workspace
  (six semesters of CGPA, 148 solved problems, a placement pipeline, 120 days of
  habit history, roadmaps, notes, expenses, notifications) from a seeded PRNG,
  so screenshots, tests and a viva demo are reproducible. The result is parsed
  by the same `AppDataSchema` every import passes through.
- **Never lose the real workspace** — `loadDemoWorkspace()` snapshots the user's
  data into `skillsync:demo:snapshot` before adopting the persona and
  `exitDemoWorkspace()` restores it byte-for-byte. The snapshot doubles as a
  crash guard: `useDemoRecovery()` runs once per document load and puts the real
  workspace back if the app was closed mid-demo. A fixed banner (rendered by the
  shell) says the demo is running and offers the single escape action.
- **No leakage** — `demoMode` lives outside `AppData`, so it is never
  persisted, exported or backed up; exports, imports and a full reset all clear
  the snapshot.

## 13. Motion & surface system

`styles.css` owns the choreography kit: `aurora-panel` (layered hero surface),
`stat-tile`, `glow-hover`, `animate-rise` with a `--i` stagger index, `sheen`
(specular sweep), `animate-drift`/`animate-breathe` ambient loops, plus themed
scrollbars, selection colour and a focus-visible ring. Two rules keep it honest:
animations touch only `opacity`/`transform` (never layout), and the widget-grid
entrance is opacity-only because the drag slots receive inline transforms that a
CSS animation would override. The global `prefers-reduced-motion` guard
collapses every duration, so the same markup serves a calm user.
