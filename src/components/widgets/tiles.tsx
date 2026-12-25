import { Link } from "@tanstack/react-router";
import { useMemo } from "react";
import {
  Activity,
  Braces,
  Briefcase,
  CheckCircle2,
  ChevronRight,
  GraduationCap,
  Timer,
  Trophy,
  Wallet,
} from "lucide-react";
import { Chip, ProgressBar } from "@/components/ui/primitives";
import { Sparkline, getAxisLabel } from "@/components/common/Charts";
import { StatValue, WidgetFrame, WidgetLink, type WidgetProps } from "./WidgetFrame";
import { useToday } from "@/hooks/use-clock";
import { useAppStore, useHydrated } from "@/store/useAppStore";
import { focusTotals } from "@/lib/focus";
import { dataForEnabledModules } from "@/lib/modules";
import { effortByDay, focusDaily } from "@/lib/trends";
import { codingStats } from "@/lib/coding";
import { careerStats } from "@/lib/career";
import { cumulativeGpa, semesterGpa } from "@/lib/cgpa";
import { dateISO, fromISO } from "@/lib/date";
import { cn } from "@/lib/utils";
import type { AppData } from "@/lib/schema";

/**
 * Compact "tile" widgets — one number, one glance.
 *
 * Every tile owns its store selectors, so the dashboard grid stays a thin
 * layout shell and a hidden widget costs nothing to render.
 */

function money(n: number) {
  const abs = Math.abs(n).toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
  return `₹${abs}`;
}

/* -------------------------------- focus today ---------------------------- */

export function FocusTodayWidget({ size, ...chrome }: WidgetProps) {
  const hydrated = useHydrated();
  const sessions = useAppStore((s) => s.focus.sessions);
  const today = useToday();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const totals = useMemo(() => focusTotals(sessions), [sessions, today]);
  return (
    <WidgetFrame
      size={size}
      title="Focus today"
      area="focus"
      solid
      icon={<Timer className="h-4 w-4" strokeWidth={2.25} />}
      action={<WidgetLink to="/focus" label="Open focus" />}
      {...chrome}
    >
      <StatValue
        value={hydrated ? totals.todayMinutes : "—"}
        unit="min"
        footnote={hydrated ? `${totals.sessionsToday} sessions` : "Loading…"}
      />
      {size !== "tile" && hydrated ? (
        <div className="mt-3 text-[12px] text-muted-foreground">
          {totals.totalMinutes} minutes of deep work logged all-time.
        </div>
      ) : null}
    </WidgetFrame>
  );
}

/* ------------------------------- habits today ---------------------------- */

export function HabitsTodayWidget({ size, ...chrome }: WidgetProps) {
  const hydrated = useHydrated();
  const habits = useAppStore((s) => s.habits);
  const logs = useAppStore((s) => s.habitLogs);
  const today = useToday();
  const done = useMemo(
    () => new Set(logs.filter((l) => l.date === today).map((l) => l.habitId)).size,
    [logs, today],
  );
  const pct = habits.length > 0 ? (done / habits.length) * 100 : 0;
  return (
    <WidgetFrame
      size={size}
      title="Habits today"
      area="habits"
      solid
      icon={<CheckCircle2 className="h-4 w-4" strokeWidth={2.25} />}
      action={<WidgetLink to="/habits" label="Open habits" />}
      {...chrome}
    >
      <StatValue value={hydrated ? `${done}/${habits.length}` : "—"} unit="done" />
      <div className="mt-3">
        <ProgressBar value={hydrated ? pct : 0} tone="gradient" />
      </div>
      {size !== "tile" && hydrated ? (
        <div className="mt-2.5 text-[12px] text-muted-foreground">
          {done === habits.length && habits.length > 0
            ? "Clean sweep — every habit logged."
            : `${habits.length - done} left to go today.`}
        </div>
      ) : null}
    </WidgetFrame>
  );
}

/* -------------------------------- momentum ------------------------------- */

export function MomentumWidget({ size, ...chrome }: WidgetProps) {
  const hydrated = useHydrated();
  const habitLogs = useAppStore((s) => s.habitLogs);
  const planner = useAppStore((s) => s.planner);
  const focusSessions = useAppStore((s) => s.focus.sessions);
  const codingProblems = useAppStore((s) => s.coding.problems);
  const roadmaps = useAppStore((s) => s.roadmaps);
  const modules = useAppStore((s) => s.preferences.modules);
  const today = useToday();
  const week = useMemo(() => {
    const data = useAppStore.getState() as unknown as AppData;
    return effortByDay(dataForEnabledModules(data, modules), 7).map((d) => ({
      label: getAxisLabel(d.label),
      value: d.value,
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [habitLogs, planner, focusSessions, codingProblems, roadmaps, modules, today]);
  const total = week.reduce((sum, d) => sum + d.value, 0);
  return (
    <WidgetFrame
      size={size}
      title="Momentum"
      area="review"
      icon={<Activity className="h-4 w-4" strokeWidth={2.25} />}
      {...chrome}
    >
      <div className="flex items-center justify-between gap-2">
        <StatValue value={hydrated ? total : "—"} unit="pts" />
      </div>
      <div className={cn("mt-2", size === "tile" ? "h-9" : "h-14")}>
        <Sparkline data={week} color="var(--primary)" />
      </div>
      <div className="mt-1.5 text-[12px] text-muted-foreground">Effort, last 7 days</div>
    </WidgetFrame>
  );
}

/* -------------------------------- deep work ------------------------------ */

export function DeepWorkWidget({ size, ...chrome }: WidgetProps) {
  const hydrated = useHydrated();
  const sessions = useAppStore((s) => s.focus.sessions);
  const today = useToday();
  const week = useMemo(() => {
    const data = useAppStore.getState() as unknown as AppData;
    return focusDaily(data, 7).map((d) => ({ label: getAxisLabel(d.label), value: d.value }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessions, today]);
  const total = week.reduce((sum, d) => sum + d.value, 0);
  return (
    <WidgetFrame
      size={size}
      title="Deep work"
      area="focus"
      icon={<Timer className="h-4 w-4" strokeWidth={2.25} />}
      {...chrome}
    >
      <StatValue value={hydrated ? total : "—"} unit="min" />
      <div className={cn("mt-2", size === "tile" ? "h-9" : "h-14")}>
        <Sparkline data={week} color="var(--primary)" />
      </div>
      <div className="mt-1.5 text-[12px] text-muted-foreground">Focus minutes, 7 days</div>
    </WidgetFrame>
  );
}

/* ------------------------------- dsa this week ---------------------------- */

export function SolvedWidget({ size, ...chrome }: WidgetProps) {
  const hydrated = useHydrated();
  const problems = useAppStore((s) => s.coding.problems);
  const today = useToday();
  const week = useMemo(() => {
    const perDay = new Map<string, number>();
    for (const p of problems) {
      const day = dateISO(new Date(p.solvedAt));
      perDay.set(day, (perDay.get(day) ?? 0) + 1);
    }
    return Array.from({ length: 7 }).map((_, i) => {
      const date = fromISO(today);
      date.setDate(date.getDate() - (6 - i));
      const iso = dateISO(date);
      return { label: getAxisLabel(iso), value: perDay.get(iso) ?? 0 };
    });
  }, [problems, today]);
  const total = week.reduce((sum, d) => sum + d.value, 0);
  return (
    <WidgetFrame
      size={size}
      title="DSA this week"
      area="coding"
      solid
      icon={<Braces className="h-4 w-4" strokeWidth={2.25} />}
      action={<WidgetLink to="/coding" label="Open coding" />}
      {...chrome}
    >
      <StatValue value={hydrated ? total : "—"} unit="solved" />
      <div className={cn("mt-2", size === "tile" ? "h-9" : "h-14")}>
        <Sparkline data={week} color="var(--primary)" />
      </div>
      <div className="mt-1.5 text-[12px] text-muted-foreground">Problems per day</div>
    </WidgetFrame>
  );
}

/* --------------------------- money this month ---------------------------- */

export function ExpensesWidget({ size, ...chrome }: WidgetProps) {
  const hydrated = useHydrated();
  const transactions = useAppStore((s) => s.expenses.transactions);
  const key = useToday().slice(0, 7);
  const month = useMemo(() => {
    let credit = 0;
    let debit = 0;
    let count = 0;
    for (const t of transactions) {
      if (dateISO(new Date(t.at)).slice(0, 7) !== key) continue;
      count += 1;
      if (t.type === "credit") credit += t.amount;
      else debit += t.amount;
    }
    return { credit, debit, count, balance: credit - debit };
  }, [transactions, key]);
  const total = month.credit + month.debit;
  const creditShare = total > 0 ? (month.credit / total) * 100 : 50;
  return (
    <WidgetFrame
      size={size}
      title="This month"
      area="expenses"
      solid
      icon={<Wallet className="h-4 w-4" strokeWidth={2.25} />}
      action={<WidgetLink to="/expenses" label="Open expenses" />}
      {...chrome}
    >
      <StatValue
        value={hydrated ? money(month.balance) : "—"}
        footnote={
          hydrated ? (
            <span className={month.balance >= 0 ? "text-success" : "text-[var(--danger)]"}>
              {month.balance >= 0 ? "Net positive" : "Net negative"} · {month.count} entries
            </span>
          ) : (
            "Loading…"
          )
        }
      />
      {hydrated && total > 0 ? (
        <div className="mt-3">
          <div className="flex h-2 w-full overflow-hidden rounded-full bg-foreground/[0.07]">
            <div
              className="h-full rounded-l-full bg-success/80 transition-[width] duration-700 ease-[var(--ease-out-soft)]"
              style={{ width: `${creditShare}%` }}
            />
            <div
              className="h-full rounded-r-full bg-[var(--danger)]/70 transition-[width] duration-700 ease-[var(--ease-out-soft)]"
              style={{ width: `${100 - creditShare}%` }}
            />
          </div>
          <div className="mt-2 flex justify-between text-[12px] text-muted-foreground">
            <span className="text-success">+{money(month.credit)}</span>
            <span className="text-[var(--danger)]">−{money(month.debit)}</span>
          </div>
        </div>
      ) : null}
    </WidgetFrame>
  );
}

/* ---------------------------------- cgpa --------------------------------- */

export function CgpaWidget({ size, ...chrome }: WidgetProps) {
  const hydrated = useHydrated();
  const semesters = useAppStore((s) => s.cgpa.semesters);
  const { cgpa, credits } = useMemo(() => cumulativeGpa(semesters), [semesters]);
  const latest = useMemo(() => {
    if (semesters.length === 0) return null;
    const last = [...semesters].sort((a, b) => b.number - a.number)[0];
    return { number: last.number, gpa: semesterGpa(last).gpa };
  }, [semesters]);
  return (
    <WidgetFrame
      size={size}
      title="CGPA"
      area="cgpa"
      solid
      icon={<GraduationCap className="h-4 w-4" strokeWidth={2.25} />}
      action={<WidgetLink to="/cgpa" label="Open CGPA" />}
      {...chrome}
    >
      <StatValue
        value={hydrated ? (cgpa === null ? "—" : cgpa.toFixed(2)) : "—"}
        footnote={
          hydrated ? (
            cgpa === null ? (
              "Add subjects to calculate"
            ) : (
              <span>
                {credits} credits
                {latest?.gpa !== null && latest
                  ? ` · Sem ${latest.number} SGPA ${latest.gpa?.toFixed(2)}`
                  : ""}
              </span>
            )
          ) : (
            "Loading…"
          )
        }
      />
      {hydrated && cgpa !== null ? (
        <div className="mt-3">
          <ProgressBar value={(cgpa / 10) * 100} tone="gradient" />
        </div>
      ) : null}
    </WidgetFrame>
  );
}

/* --------------------------------- career -------------------------------- */

export function CareerWidget({ size, ...chrome }: WidgetProps) {
  const hydrated = useHydrated();
  const applications = useAppStore((s) => s.career.applications);
  const stats = useMemo(() => careerStats(applications), [applications]);
  return (
    <WidgetFrame
      size={size}
      title="Pipeline"
      area="career"
      solid
      icon={<Briefcase className="h-4 w-4" strokeWidth={2.25} />}
      action={<WidgetLink to="/career" label="Open career" />}
      {...chrome}
    >
      <StatValue
        value={hydrated ? stats.active : "—"}
        unit="active"
        footnote={
          hydrated ? (
            <span>
              {stats.total} applied · {stats.interviewStages} rounds cleared
            </span>
          ) : (
            "Loading…"
          )
        }
      />
      {size !== "tile" && hydrated ? (
        <div className="mt-3 flex flex-wrap gap-1.5">
          <Chip tone="success">{stats.offers} offers</Chip>
          <Chip tone="primary">{stats.referrals} referrals</Chip>
          <Chip>{stats.responseRate}% response</Chip>
        </div>
      ) : null}
    </WidgetFrame>
  );
}

/* ------------------------------ contest rating --------------------------- */

export function RatingWidget({ size, ...chrome }: WidgetProps) {
  const hydrated = useHydrated();
  const problems = useAppStore((s) => s.coding.problems);
  const rating = useAppStore((s) => s.coding.rating);
  const maxRating = useAppStore((s) => s.coding.maxRating);
  const stats = useMemo(() => codingStats(problems), [problems]);
  return (
    <WidgetFrame
      size={size}
      title="Contest rating"
      area="coding"
      icon={<Trophy className="h-4 w-4" strokeWidth={2.25} />}
      action={<WidgetLink to="/coding" label="Open coding" />}
      {...chrome}
    >
      <StatValue
        value={hydrated ? (rating > 0 ? rating : "—") : "—"}
        footnote={
          hydrated ? (
            <span>
              {maxRating > 0 ? `Peak ${maxRating}` : "No rating yet"} · {stats.currentStreak}-day
              solve streak
            </span>
          ) : (
            "Loading…"
          )
        }
      />
      {hydrated && maxRating > 0 ? (
        <div className="mt-3">
          <ProgressBar value={(rating / maxRating) * 100} tone="gradient" />
        </div>
      ) : null}
    </WidgetFrame>
  );
}
