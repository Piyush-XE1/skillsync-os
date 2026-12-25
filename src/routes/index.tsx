import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Bell, Check, LayoutGrid, Plus, Search, SlidersHorizontal, X } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { WidgetGrid } from "@/components/widgets/WidgetGrid";
import { DashboardGuidance } from "@/components/dashboard/DashboardGuidance";
import { WidgetCustomizer } from "@/components/widgets/WidgetCustomizer";
import { useAppStore } from "@/store/useAppStore";
import { visibleWidgets } from "@/lib/widgets";
import { haptics } from "@/lib/haptics";
import { sound } from "@/lib/sound";
import { cn } from "@/lib/utils";
import { todayISO } from "@/lib/date";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SkillSync OS — Dashboard" },
      {
        name: "description",
        content:
          "Your local-first dashboard for aims, learning, habits, projects, identity, reflection, and deliberate practice.",
      },
      { property: "og:title", content: "SkillSync OS — Dashboard" },
      {
        property: "og:description",
        content: "Study, habits, money and goals in one private dashboard.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Dashboard,
});

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 5) return "A quiet hour";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  if (hour < 22) return "Good evening";
  return "The day closes";
}

/** The dashboard: greeting, guidance, and the widget grid the user arranges. */
function Dashboard() {
  const profile = useAppStore((state) => state.profile);
  const layout = useAppStore((state) => state.widgets);
  const modules = useAppStore((state) => state.preferences.modules);

  const [customizing, setCustomizing] = useState(false);
  const [openCustomizer, setOpenCustomizer] = useState(false);

  const shownCount = visibleWidgets(layout, modules).length;
  const firstName = profile.name.trim().split(/\s+/)[0] || "Learner";

  const startCustomizing = () => {
    haptics.impact();
    sound.open();
    setCustomizing(true);
    toast("Customize mode", {
      description: "Drag a card by its grip to rearrange. Tap × to remove one.",
      duration: 4200,
    });
  };

  const finishCustomizing = () => {
    haptics.success();
    sound.success();
    setCustomizing(false);
  };

  return (
    <AppShell>
      <HomeHeader firstName={firstName} avatar={profile.avatar} />

      <div className="px-3 lg:px-0">
        <DashboardGuidance />

        <section aria-labelledby="dashboard-heading">
          <div className="mb-3 flex items-center justify-between gap-4 px-2 lg:px-0">
            <h2 id="dashboard-heading" className="editorial-section-title">
              {customizing ? "Drag to rearrange" : "Dashboard"}
            </h2>

            <div className="flex shrink-0 items-center gap-2">
              {customizing ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      sound.open();
                      setOpenCustomizer(true);
                    }}
                    className="pressable bg-surface flex h-10 items-center gap-2 rounded-full px-4 text-[13px] font-bold"
                  >
                    <SlidersHorizontal className="h-4 w-4" strokeWidth={2} />
                    <span className="hidden sm:inline">Widgets</span>
                  </button>
                  <button
                    type="button"
                    onClick={finishCustomizing}
                    className="pressable gradient-primary flex h-10 items-center gap-2 rounded-full px-4 text-[13px] font-bold"
                  >
                    <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                    Done
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={startCustomizing}
                  className="pressable bg-surface flex h-10 items-center gap-2 rounded-full px-4 text-[13px] font-bold"
                >
                  <LayoutGrid className="h-4 w-4" strokeWidth={2} />
                  Customize
                </button>
              )}
            </div>
          </div>

          {customizing ? (
            <div className="mb-4 flex items-center gap-2 rounded-2xl border border-dashed border-primary/40 bg-primary/[0.04] px-3.5 py-2.5 text-[13px] text-muted-foreground">
              <LayoutGrid className="h-3.5 w-3.5 shrink-0 text-primary" strokeWidth={2} />
              <span className="min-w-0 flex-1">
                Drag by the grip, or focus one and press{" "}
                <kbd className="border border-transparent bg-surface-2-2 px-1 font-numerical text-[12px]">
                  Space
                </kbd>{" "}
                then the arrow keys.
              </span>
              <button
                type="button"
                onClick={() => {
                  sound.close();
                  setCustomizing(false);
                }}
                aria-label="Exit customize mode"
                className="pressable flex h-7 w-7 items-center justify-center border border-transparent bg-surface-2-2 text-muted-foreground hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" strokeWidth={2} />
              </button>
            </div>
          ) : null}

          <WidgetGrid customizing={customizing} />
        </section>
      </div>

      <WidgetCustomizer
        open={openCustomizer}
        onClose={() => {
          sound.close();
          setOpenCustomizer(false);
        }}
      />

      {customizing ? (
        <button
          type="button"
          onClick={finishCustomizing}
          className={cn(
            "gradient-primary fixed bottom-28 right-4 z-30 flex h-14 items-center gap-2 rounded-2xl px-5 shadow-[var(--shadow-float)]",
            "transition-transform active:scale-[0.98] lg:bottom-10 lg:right-10",
          )}
        >
          <Check className="h-5 w-5 text-primary-foreground" strokeWidth={2.25} />
          <span className="text-[14px] font-bold">Done</span>
        </button>
      ) : (
        <Link
          to="/planner"
          aria-label="Add task"
          onClick={() => {
            haptics.tap();
            sound.tap();
          }}
          className="gradient-primary fixed bottom-28 right-4 z-30 flex h-14 w-14 items-center justify-center gap-2 rounded-2xl shadow-[var(--shadow-float)] transition-transform active:scale-[0.98] lg:bottom-10 lg:right-10 lg:w-auto lg:px-5"
        >
          <Plus className="h-5 w-5 text-primary-foreground" strokeWidth={2.25} />
          <span className="hidden text-[14px] font-bold lg:inline">Add task</span>
        </Link>
      )}
    </AppShell>
  );
}

function HomeHeader({ firstName, avatar }: { firstName: string; avatar?: string }) {
  const now = new Date();
  return (
    <header className="px-5 pt-2 lg:px-0">
      <div className="flex items-center justify-between gap-4">
        <p className="text-[14px] font-semibold text-muted-foreground">
          {now.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}
        </p>
        <nav aria-label="Home utilities" className="flex items-center gap-2">
          <Link to="/search" aria-label="Search SkillSync" className={ROUND_LINK}>
            <Search className="h-5 w-5" strokeWidth={2} />
          </Link>
          <Link to="/notifications" aria-label="Notifications" className={ROUND_LINK}>
            <Bell className="h-5 w-5" strokeWidth={2} />
            <UnreadBadge />
          </Link>
          <Link to="/profile" aria-label="Profile" className={cn(ROUND_LINK, "lg:hidden")}>
            {avatar ? (
              <img src={avatar} alt="" className="h-full w-full rounded-full object-cover" />
            ) : (
              <span className="text-[15px] font-bold">{firstName.charAt(0).toUpperCase()}</span>
            )}
          </Link>
        </nav>
      </div>
      <h1 className="editorial-page-title mt-6">
        {greeting()},
        <br />
        {firstName}
      </h1>
      <TodaySummary />
    </header>
  );
}

const ROUND_LINK =
  "pressable focus-ring relative flex h-11 w-11 items-center justify-center rounded-full bg-surface text-foreground hover:bg-surface-2";

/** One sentence on what is left today, from the modules that are switched on. */
function TodaySummary() {
  const modules = useAppStore((state) => state.preferences.modules);
  const planner = useAppStore((state) => state.planner);
  const habits = useAppStore((state) => state.habits);
  const logs = useAppStore((state) => state.habitLogs);
  const today = todayISO();
  const tasks = modules.planner
    ? planner.filter((task) => task.date === today && !task.done).length
    : 0;
  const logged = new Set(logs.filter((log) => log.date === today).map((log) => log.habitId));
  const left = modules.habits ? habits.filter((habit) => !logged.has(habit.id)).length : 0;
  const parts = [
    tasks > 0 && `${tasks} ${tasks === 1 ? "task" : "tasks"}`,
    left > 0 && `${left} ${left === 1 ? "habit" : "habits"}`,
  ].filter(Boolean);

  return (
    <p className="mb-7 mt-3 text-[16px] font-medium text-muted-foreground">
      {parts.length ? `${parts.join(" and ")} left today.` : "Nothing left on today's list."}
    </p>
  );
}

function UnreadBadge() {
  const unread = useAppStore(
    (state) => state.notifications?.items?.filter((item) => !item.read).length ?? 0,
  );
  if (!unread) return null;
  return (
    <span className="font-numerical absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#ff8f5e] px-1 text-[11px] font-bold text-primary-foreground">
      {unread > 9 ? "9+" : unread}
    </span>
  );
}
