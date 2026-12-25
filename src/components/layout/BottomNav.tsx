import { useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  CalendarHeart,
  ChartNoAxesColumn,
  Grid2x2,
  House,
  Search,
  Target,
  User,
  Users,
  type LucideIcon,
} from "lucide-react";
import { BottomSheet } from "@/components/edit/Sheet";
import { cn } from "@/lib/utils";
import { areaForPath } from "@/lib/areas";
import { haptics } from "@/lib/haptics";
import { sound } from "@/lib/sound";
import { useKeyboardOpen, useOverlayOpen } from "@/hooks/use-keyboard-inset";
import { orderedModules } from "@/lib/modules";
import { useAppStore } from "@/store/useAppStore";

/** Modules shown in the bar itself; everything else lives in the "All" sheet. */
const PINNED = 3;

const MORE = [
  { to: "/people", label: "People", icon: Users },
  { to: "/goals", label: "Aims", icon: Target },
  { to: "/review", label: "Review", icon: CalendarHeart },
  { to: "/analytics", label: "Analytics", icon: ChartNoAxesColumn },
  { to: "/search", label: "Search", icon: Search },
  { to: "/profile", label: "Profile", icon: User },
] as const;

const ITEM = "focus-ring flex min-w-0 flex-1 flex-col items-center gap-1 rounded-xl py-1";

function ItemBody({
  icon: Icon,
  label,
  active,
}: {
  icon: LucideIcon;
  label: string;
  active: boolean;
}) {
  return (
    <>
      <span
        className={cn(
          "flex h-8 w-14 items-center justify-center rounded-full transition-colors duration-200",
          active ? "bg-primary text-primary-foreground" : "text-muted-foreground",
        )}
      >
        <Icon className="h-5 w-5" strokeWidth={active ? 2.25 : 1.9} />
      </span>
      <span
        className={cn(
          "max-w-full truncate text-[11px] font-semibold",
          active ? "text-foreground" : "text-muted-foreground",
        )}
      >
        {label}
      </span>
    </>
  );
}

export function BottomNav() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const modules = useAppStore((state) => state.preferences.modules);
  const moduleOrder = useAppStore((state) => state.preferences.moduleOrder);
  const keyboardOpen = useKeyboardOpen();
  const overlayOpen = useOverlayOpen();
  const [open, setOpen] = useState(false);
  const hidden = keyboardOpen || overlayOpen;

  const enabled = orderedModules(modules, moduleOrder);
  const pinned = enabled.slice(0, PINNED);
  const isActive = (route: string) =>
    route === "/" ? pathname === "/" : pathname === route || pathname.startsWith(`${route}/`);
  const elsewhere = pathname !== "/" && !pinned.some((module) => isActive(module.route));

  const select = (active: boolean) => {
    if (active) return;
    haptics.selection();
    sound.select();
  };

  const all = [
    ...enabled.map(({ route, navLabel, icon }) => ({ to: route, label: navLabel, icon })),
    ...MORE,
  ];

  return (
    <>
      <nav
        aria-label="Primary"
        aria-hidden={hidden}
        className={cn(
          "pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-[max(env(safe-area-inset-bottom),10px)] transition-all duration-200 ease-[var(--ease-out-soft)] lg:hidden",
          hidden && "translate-y-[140%] opacity-0",
        )}
      >
        <div
          className={cn(
            "card-elevated flex w-full max-w-lg items-stretch rounded-3xl p-2",
            hidden ? "pointer-events-none" : "pointer-events-auto",
          )}
        >
          <Link
            to="/"
            aria-label="Dashboard"
            aria-current={isActive("/") ? "page" : undefined}
            onClick={() => select(isActive("/"))}
            className={ITEM}
          >
            <ItemBody icon={House} label="Home" active={isActive("/")} />
          </Link>
          {pinned.map((module) => {
            const active = isActive(module.route);
            return (
              <Link
                key={module.key}
                to={module.route}
                aria-label={module.navLabel}
                aria-current={active ? "page" : undefined}
                onClick={() => select(active)}
                className={ITEM}
              >
                <ItemBody icon={module.icon} label={module.navLabel} active={active} />
              </Link>
            );
          })}
          <button
            type="button"
            aria-label="All sections"
            aria-haspopup="dialog"
            aria-expanded={open}
            onClick={() => {
              haptics.tap();
              setOpen(true);
            }}
            className={ITEM}
          >
            <ItemBody icon={Grid2x2} label="All" active={elsewhere} />
          </button>
        </div>
      </nav>

      <BottomSheet open={open} onClose={() => setOpen(false)} title="Everything">
        <nav aria-label="All sections" className="grid grid-cols-3 gap-2.5 pb-2">
          {all.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              data-area={areaForPath(to)}
              aria-current={isActive(to) ? "page" : undefined}
              onClick={() => {
                select(isActive(to));
                setOpen(false);
              }}
              className="block-solid pressable focus-ring flex aspect-[1.15] min-w-0 flex-col justify-between rounded-2xl p-3"
            >
              <Icon className="h-6 w-6" strokeWidth={2} />
              <span className="truncate text-[13px] font-bold tracking-[-0.01em]">{label}</span>
            </Link>
          ))}
        </nav>
      </BottomSheet>
    </>
  );
}
