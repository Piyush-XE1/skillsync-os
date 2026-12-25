import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { BottomNav } from "./BottomNav";
import { SideNav } from "./SideNav";
import { useHapticPreferences } from "@/hooks/use-haptics";
import { useSoundPreferences } from "@/hooks/use-sound";
import { useKeyboardShortcuts } from "@/hooks/use-keyboard-shortcuts";
import { useDemoRecovery } from "@/hooks/use-demo-recovery";
import { DemoBanner } from "./DemoBanner";
import { SkillSyncLogo } from "@/components/brand/SkillSyncLogo";

/**
 * Responsive application shell.
 * - `< lg` — mobile layout with the floating bottom navigation.
 * - `>= lg` — permanent collapsible sidebar, content in a centered container.
 */
export function AppShell({ children }: { children: ReactNode }) {
  useHapticPreferences();
  useSoundPreferences();
  useKeyboardShortcuts();
  useDemoRecovery();
  // Automatic copies are handled by the single backup scheduler
  // (`startAutoScheduler`, mounted once in the root route). Doing it here per
  // screen meant every route serialised the whole workspace on a 1.5s debounce.
  return (
    <div className="relative flex min-h-[100dvh] w-full">
      <ScrollProgress />
      <DemoBanner />
      <SideNav />
      <div className="flex min-w-0 flex-1 flex-col">
        <main className="animate-float-in flex-1 pb-32 pt-[max(env(safe-area-inset-top),12px)] lg:pb-16 lg:pt-8">
          <div className="mx-auto w-full max-w-screen-sm md:max-w-screen-md lg:max-w-screen-lg lg:px-6 xl:max-w-screen-xl">
            {children}
          </div>
        </main>
        <BottomNav />
      </div>
    </div>
  );
}

/**
 * Two-pixel scroll rail across the very top of the viewport — a cheap,
 * always-correct answer to "how much is left in this page". Written with rAF at
 * most once per frame, and animated with `transform` so it never triggers
 * layout while scrolling.
 */
function ScrollProgress() {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      const pct = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      if (ref.current) ref.current.style.transform = `scaleX(${pct})`;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div
      aria-hidden
      ref={ref}
      style={{ transform: "scaleX(0)" }}
      className="gradient-primary pointer-events-none fixed inset-x-0 top-0 z-[70] h-[2px] origin-left opacity-80"
    />
  );
}

export function AppFooter() {
  return (
    <footer className="mt-14 flex flex-col items-center gap-2 px-6 pb-4 text-center text-[13px] text-muted-foreground">
      <SkillSyncLogo size={28} />
      <span>SkillSync OS, by Piyush</span>
    </footer>
  );
}

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  right,
  sticky = false,
  hero,
}: {
  eyebrow?: ReactNode;
  title: string;
  subtitle?: string;
  right?: ReactNode;
  sticky?: boolean;
  /** Optional summary statistics / visual rendered under the title. */
  hero?: ReactNode;
}) {
  return (
    <header className={cn("mb-6 px-3 lg:mb-8 lg:px-0", sticky && "sticky top-2 z-50 lg:static")}>
      <div className="block-solid rounded-[28px] p-5 lg:p-8">
        {eyebrow ? <div className="editorial-kicker mb-3">{eyebrow}</div> : null}
        <div className="flex items-end justify-between gap-4">
          <div className="min-w-0 flex-1">
            <h1 className="editorial-page-title">{title}</h1>
            {subtitle ? (
              <p className="mt-3 max-w-[52ch] text-[14px] font-medium leading-relaxed text-muted-foreground lg:text-[15px]">
                {subtitle}
              </p>
            ) : null}
          </div>
          {right ? <div className="shrink-0 self-start">{right}</div> : null}
        </div>
        {hero ? <div className="mt-6">{hero}</div> : null}
      </div>
    </header>
  );
}
