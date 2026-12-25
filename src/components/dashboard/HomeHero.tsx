import { useEffect, useMemo, useRef } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { Bell, Check, PartyPopper, Plus, Search } from "lucide-react";
import { useClock } from "@/hooks/use-clock";
import { fromISO } from "@/lib/date";
import { fireConfetti } from "@/lib/confetti";
import { haptics } from "@/lib/haptics";
import { sound } from "@/lib/sound";
import { setStatusBar } from "@/lib/status-bar";
import { todayQueue, type QueueItem } from "@/lib/today";
import { cn } from "@/lib/utils";
import { useAppStore, useHydrated } from "@/store/useAppStore";

function greeting(hour: number): string {
  if (hour < 5) return "Still up";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

const ROUND_LINK =
  "pressable focus-ring relative flex h-11 w-11 items-center justify-center rounded-full bg-surface text-foreground";

/** The top of Home: who, how far today is, and the one thing to do next. */
export function HomeHero() {
  const ref = useRef<HTMLElement>(null);
  const { today, hour } = useClock();
  const name = useAppStore((state) => state.profile.name);
  const avatar = useAppStore((state) => state.profile.avatar);
  const firstName = name.trim().split(/\s+/)[0] || "Learner";

  // The hero runs under the system clock, so the clock follows it: white over
  // cobalt, dark once the hero has scrolled away or Home is left.
  useEffect(() => {
    const hero = ref.current;
    if (!hero || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => setStatusBar(entry.isIntersecting ? "on-brand" : "on-page"),
      { rootMargin: "0px 0px -95% 0px" },
    );
    observer.observe(hero);
    return () => {
      observer.disconnect();
      setStatusBar("on-page");
    };
  }, []);

  return (
    <header
      ref={ref}
      className="block-brand home-hero -mt-[max(var(--safe-top),12px)] mb-7 rounded-b-[36px] px-5 pb-5 pt-[calc(max(var(--safe-top),12px)+8px)] lg:mt-0 lg:rounded-[36px] lg:p-8"
    >
      <div className="flex items-center justify-between gap-4">
        <p className="min-w-0 truncate text-[14px] font-semibold text-muted-foreground">
          {fromISO(today).toLocaleDateString(undefined, {
            weekday: "long",
            day: "numeric",
            month: "long",
          })}
        </p>
        <nav aria-label="Home utilities" className="flex shrink-0 items-center gap-2">
          <Link to="/search" aria-label="Search SkillSync" className={ROUND_LINK}>
            <Search className="h-5 w-5" strokeWidth={2.25} />
          </Link>
          <Link to="/notifications" aria-label="Notifications" className={ROUND_LINK}>
            <Bell className="h-5 w-5" strokeWidth={2.25} />
            <UnreadBadge />
          </Link>
          <Link to="/profile" aria-label="Profile" className={cn(ROUND_LINK, "lg:hidden")}>
            {avatar ? (
              <img src={avatar} alt="" className="h-full w-full rounded-full object-cover" />
            ) : (
              <span className="text-[16px] font-extrabold">
                {firstName.charAt(0).toUpperCase()}
              </span>
            )}
          </Link>
        </nav>
      </div>

      <h1 className="editorial-page-title mt-7 [overflow-wrap:anywhere]">
        {greeting(hour)},
        <br />
        {firstName}
      </h1>

      <TodayPanel today={today} />
    </header>
  );
}

function TodayPanel({ today }: { today: string }) {
  const hydrated = useHydrated();
  const modules = useAppStore((state) => state.preferences.modules);
  const planner = useAppStore((state) => state.planner);
  const habits = useAppStore((state) => state.habits);
  const habitLogs = useAppStore((state) => state.habitLogs);

  const queue = useMemo(
    () =>
      todayQueue({
        planner: modules.planner ? planner : [],
        habits: modules.habits ? habits : [],
        habitLogs,
        today,
      }),
    [planner, habits, habitLogs, modules.planner, modules.habits, today],
  );
  const next = queue.items[0];

  const finish = (item: QueueItem) => {
    const store = useAppStore.getState();
    // Read the store again: a second tap in the same frame must not undo the first.
    if (item.kind === "task") {
      if (store.planner.find((task) => task.id === item.id)?.done) return;
      store.updatePlannerTask(item.id, { done: true });
    } else {
      if (store.habitLogs.some((log) => log.habitId === item.id && log.date === today)) return;
      store.toggleHabitToday(item.id, today);
    }
    haptics.success();
    sound.complete();
    if (queue.items.length === 1) {
      fireConfetti({ count: 70, origin: { x: 0.5, y: 0.4 }, ttl: 1.6 });
      sound.streak();
    }
    toast(`${item.title} done`, {
      // One message, replaced: ticking off a run of things never stacks them up.
      id: "home-done",
      duration: 3500,
      action: {
        label: "Undo",
        onClick: () => {
          const state = useAppStore.getState();
          if (item.kind === "task") state.updatePlannerTask(item.id, { done: false });
          else if (state.habitLogs.some((log) => log.habitId === item.id && log.date === today))
            state.toggleHabitToday(item.id, today);
        },
      },
    });
  };

  if (!hydrated) return <div className="mt-6 h-[150px]" aria-hidden />;

  return (
    <div className="mt-6">
      {queue.total > 0 ? (
        <>
          <p className="text-[16px] font-semibold">
            {next ? `${queue.done} of ${queue.total} done today` : "Everything is done today"}
          </p>
          <Progress done={queue.done} total={queue.total} />
        </>
      ) : null}

      <div data-area="home" className="home-sheet mt-5 flex items-center gap-3 rounded-[24px] p-3">
        {next ? (
          <button
            type="button"
            onClick={() => finish(next)}
            aria-label={`Mark ${next.title} done`}
            className="pressable focus-ring flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--brand-pop)] text-[var(--ink)]"
          >
            <Check className="h-6 w-6" strokeWidth={3} />
          </button>
        ) : (
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-surface-2 text-primary">
            <PartyPopper className="h-6 w-6" strokeWidth={2} />
          </span>
        )}
        <div key={next?.key ?? "clear"} className="animate-float-in min-w-0 flex-1">
          <p className="truncate text-[16px] font-bold tracking-[-0.02em]">
            {next ? next.title : queue.total > 0 ? "Enjoy the rest of it" : "Nothing planned yet"}
          </p>
          <p className="truncate text-[13px] font-medium text-muted-foreground">
            {next
              ? `${next.meta}, ${queue.items.length === 1 ? "last one" : `${queue.items.length - 1} more after this`}`
              : queue.total > 0
                ? "Tomorrow starts fresh."
                : "Add one thing for today."}
          </p>
        </div>
        {modules.planner ? (
          <Link
            to="/planner"
            aria-label="Add task"
            onClick={() => {
              haptics.tap();
              sound.tap();
            }}
            className="pressable focus-ring flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground"
          >
            <Plus className="h-6 w-6" strokeWidth={2.5} />
          </Link>
        ) : null}
      </div>
    </div>
  );
}

/** One segment per item while they are countable, a plain bar beyond that. */
function Progress({ done, total }: { done: number; total: number }) {
  return (
    <div
      role="progressbar"
      aria-label="Done today"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={done}
      className="mt-3 flex h-3 gap-1"
    >
      {total <= 16 ? (
        Array.from({ length: total }, (_, index) => (
          <span
            key={index}
            className={cn(
              "min-w-0 flex-1 rounded-full transition-colors duration-300",
              index < done ? "bg-[var(--brand-pop)]" : "bg-surface-2",
            )}
          />
        ))
      ) : (
        <span className="flex-1 overflow-hidden rounded-full bg-surface-2">
          <span
            className="block h-full origin-left rounded-full bg-[var(--brand-pop)] transition-transform duration-500"
            style={{ transform: `scaleX(${done / total})` }}
          />
        </span>
      )}
    </div>
  );
}

function UnreadBadge() {
  const unread = useAppStore(
    (state) => state.notifications?.items?.filter((item) => !item.read).length ?? 0,
  );
  if (!unread) return null;
  return (
    <span className="font-numerical absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--brand-pop)] px-1 text-[12px] font-extrabold text-[var(--ink)]">
      {unread > 9 ? "9+" : unread}
    </span>
  );
}
