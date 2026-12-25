import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Check, LayoutGrid, SlidersHorizontal } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { WidgetGrid } from "@/components/widgets/WidgetGrid";
import { HomeHero } from "@/components/dashboard/HomeHero";
import { DashboardGuidance } from "@/components/dashboard/DashboardGuidance";
import { WidgetCustomizer } from "@/components/widgets/WidgetCustomizer";
import { useAppStore } from "@/store/useAppStore";
import { haptics } from "@/lib/haptics";
import { sound } from "@/lib/sound";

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

/** The dashboard: greeting, guidance, and the widget grid the user arranges. */
function Dashboard() {
  const layout = useAppStore((state) => state.widgets);
  const modules = useAppStore((state) => state.preferences.modules);

  const [customizing, setCustomizing] = useState(false);
  const [openCustomizer, setOpenCustomizer] = useState(false);

  const startCustomizing = () => {
    haptics.impact();
    sound.open();
    setCustomizing(true);
  };

  const finishCustomizing = () => {
    haptics.success();
    sound.success();
    setCustomizing(false);
  };

  return (
    <AppShell>
      <HomeHero />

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
                    Widgets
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
                Hold a card by its dots to move it. Tap × to take it off.
                <span className="hidden lg:inline">
                  {" "}
                  With a keyboard, press Space and then the arrow keys.
                </span>
              </span>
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
        <div className="pointer-events-none fixed inset-x-0 bottom-[calc(max(var(--safe-bottom),10px)+88px)] z-30 flex justify-center lg:bottom-10">
          <button
            type="button"
            onClick={finishCustomizing}
            className="pressable gradient-primary pointer-events-auto flex h-14 items-center gap-2 rounded-full px-6 text-[15px] font-bold shadow-[var(--shadow-float)]"
          >
            <Check className="h-5 w-5" strokeWidth={2.5} />
            Done
          </button>
        </div>
      ) : null}
    </AppShell>
  );
}
