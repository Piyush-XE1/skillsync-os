import { useState } from "react";
import { SkillSyncLogo } from "@/components/brand/SkillSyncLogo";

import { Link, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard,
  GraduationCap,
  FolderKanban,
  CalendarRange,
  Flame,
  Wallet,
  User,
  PanelLeftClose,
  PanelLeftOpen,
  Timer,
  Award,
  Search,
  Braces,
  Briefcase,
  Target,
  CalendarHeart,
  Sparkles,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { areaForPath } from "@/lib/areas";
import { haptics } from "@/lib/haptics";
import { sound } from "@/lib/sound";
import { useAppStore } from "@/store/useAppStore";
import type { ModuleKey } from "@/lib/schema";

type Item = {
  to:
    | "/"
    | "/learn"
    | "/projects"
    | "/people"
    | "/planner"
    | "/habits"
    | "/notes"
    | "/expenses"
    | "/focus"
    | "/cgpa"
    | "/coding"
    | "/career"
    | "/goals"
    | "/review"
    | "/search"
    | "/profile"
    | "/showcase";
  label: string;
  icon: typeof LayoutDashboard;
  exact?: boolean;
  /** Module flag that gates this entry. */
  module?: ModuleKey;
  kbd?: string;
};

const items: Item[] = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { to: "/learn", label: "Roadmaps", icon: GraduationCap, module: "roadmaps" },
  { to: "/focus", label: "Focus", icon: Timer, module: "focus", kbd: "F" },
  { to: "/projects", label: "Projects", icon: FolderKanban, module: "projects" },
  { to: "/planner", label: "Planner", icon: CalendarRange, module: "planner" },
  { to: "/people", label: "People I Met", icon: Users },
  { to: "/cgpa", label: "CGPA", icon: Award, module: "cgpa" },
  { to: "/habits", label: "Habits", icon: Flame, module: "habits" },
  { to: "/notes", label: "Notes", icon: Sparkles, module: "notes" },
  { to: "/expenses", label: "Expenses", icon: Wallet, module: "expenses" },
  { to: "/coding", label: "Code", icon: Braces, module: "coding", kbd: "C" },
  { to: "/career", label: "Career", icon: Briefcase, module: "career" },
  { to: "/goals", label: "Aims", icon: Target, kbd: "G" },
  { to: "/review", label: "Review", icon: CalendarHeart, kbd: "R" },
  { to: "/search", label: "Search", icon: Search, kbd: "⌘K" },
  { to: "/profile", label: "Profile", icon: User },
  { to: "/showcase", label: "Project", icon: Sparkles, kbd: "?" },
];

const STORAGE_KEY = "skillsync.sidebar.collapsed";

function readCollapsed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

/** Permanent, collapsible sidebar. Rendered from `lg` up only. */
export function SideNav() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const modules = useAppStore((s) => s.preferences.modules);
  // Lazy initial state: AppShell remounts on every navigation, so reading the
  // persisted value in an effect made the sidebar flash expanded for a frame
  // on every route change. Initializing synchronously keeps it stable.
  const [collapsed, setCollapsed] = useState(readCollapsed);

  const visible = items.filter((item) => !item.module || modules[item.module]);

  function toggle() {
    setCollapsed((c) => {
      try {
        localStorage.setItem(STORAGE_KEY, c ? "0" : "1");
      } catch {
        /* ignore */
      }
      return !c;
    });
  }

  return (
    <aside
      aria-label="Primary"
      data-collapsed={collapsed ? "true" : "false"}
      className={cn(
        "sticky top-0 hidden h-[100dvh] shrink-0 flex-col gap-2 px-3 py-5 transition-[width] duration-300 ease-[var(--ease-out-soft)] lg:flex",
        collapsed ? "w-[76px]" : "w-[248px]",
      )}
    >
      <div
        className={cn(
          "mb-2 flex items-center gap-2 pb-2",
          collapsed ? "justify-center" : "justify-between",
        )}
      >
        {collapsed ? (
          <SkillSyncLogo size={26} />
        ) : (
          <div className="flex min-w-0 items-center gap-2.5 pl-1">
            <SkillSyncLogo size={26} />
            <span className="truncate text-[17px] font-extrabold tracking-[-0.03em]">
              SkillSync
            </span>
          </div>
        )}

        <button
          onClick={() => {
            haptics.tap();
            sound.tap();
            toggle();
          }}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="pressable flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-transparent text-muted-foreground transition-colors hover:border-border hover:bg-surface hover:text-foreground"
        >
          {collapsed ? (
            <PanelLeftOpen className="h-[18px] w-[18px]" strokeWidth={1.75} />
          ) : (
            <PanelLeftClose className="h-[18px] w-[18px]" strokeWidth={1.75} />
          )}
        </button>
      </div>

      <nav className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto no-scrollbar">
        {visible.map((item) => {
          const active = item.exact
            ? pathname === item.to
            : pathname === item.to || pathname.startsWith(item.to + "/");
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              title={collapsed ? item.label : undefined}
              onClick={() => {
                if (!active) {
                  haptics.selection();
                  sound.select();
                }
              }}
              data-area={areaForPath(item.to)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group flex min-h-10 shrink-0 items-center gap-3 rounded-xl border border-transparent px-3 transition-colors duration-200 ease-[var(--ease-out-soft)]",
                collapsed && "justify-center px-0",
                active
                  ? "block-solid font-bold"
                  : "font-semibold text-muted-foreground hover:bg-surface hover:text-foreground",
              )}
            >
              <Icon
                className={cn("h-[18px] w-[18px] shrink-0", !active && "text-primary")}
                strokeWidth={2}
              />
              {collapsed ? null : (
                <>
                  <span className="truncate text-[14px] tracking-[-0.01em]">{item.label}</span>
                  {item.kbd ? (
                    <kbd className="ml-auto text-[12px] font-medium text-muted-foreground">
                      {item.kbd}
                    </kbd>
                  ) : null}
                </>
              )}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
