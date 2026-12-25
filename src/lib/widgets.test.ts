import { describe, it, expect } from "vitest";
import {
  WIDGET_DEFINITIONS,
  WIDGET_IDS,
  WIDGET_SPAN_CLASS,
  applyWidgetOrder,
  availableWidgets,
  defaultWidgetLayout,
  isWidgetId,
  isWidgetSize,
  moveWidget,
  nextWidgetSize,
  normalizeWidgetLayout,
  resetWidgetLayout,
  setWidgetSize,
  setWidgetVisible,
  visibleWidgets,
  type WidgetPlacement,
} from "./widgets";

const ALL_MODULES = {
  expenses: true,
  focus: true,
  cgpa: true,
  coding: true,
  career: true,
  habits: true,
  notes: true,
  roadmaps: true,
  projects: true,
  planner: true,
};
const NO_MODULES = {
  expenses: false,
  focus: false,
  cgpa: false,
  coding: false,
  career: false,
  habits: false,
  notes: false,
  roadmaps: false,
  projects: false,
  planner: false,
};

const ids = (layout: WidgetPlacement[]) => layout.map((entry) => entry.id);

describe("catalogue", () => {
  it("has a unique, self-consistent definition per id", () => {
    expect(new Set(WIDGET_IDS).size).toBe(WIDGET_IDS.length);
    expect(WIDGET_DEFINITIONS.length).toBe(WIDGET_IDS.length);
    for (const def of WIDGET_DEFINITIONS) {
      expect(isWidgetId(def.id)).toBe(true);
      expect(def.title.length).toBeGreaterThan(0);
      expect(def.hint.length).toBeGreaterThan(0);
      expect(def.sizes.length).toBeGreaterThan(0);
      expect(def.sizes).toContain(def.defaultSize);
      expect(isWidgetSize(def.defaultSize)).toBe(true);
    }
  });

  it("gates module widgets behind their module flag", () => {
    expect(availableWidgets(NO_MODULES).some((d) => d.id === "expenses")).toBe(false);
    expect(availableWidgets(ALL_MODULES).some((d) => d.id === "expenses")).toBe(true);
    expect(availableWidgets(NO_MODULES).every((d) => !d.module)).toBe(true);
  });

  it("maps every size to a grid span", () => {
    expect(Object.keys(WIDGET_SPAN_CLASS).sort()).toEqual(["full", "tile", "wide"]);
  });
});

describe("normalizeWidgetLayout", () => {
  it("returns the shipped layout for empty or junk input", () => {
    expect(ids(normalizeWidgetLayout(undefined))).toEqual(ids(defaultWidgetLayout()));
    expect(normalizeWidgetLayout([])).toEqual(defaultWidgetLayout());
    expect(normalizeWidgetLayout("nope")).toEqual(defaultWidgetLayout());
    expect(normalizeWidgetLayout([null, 3, {}])).toEqual(defaultWidgetLayout());
  });

  it("drops unknown and duplicate ids", () => {
    const out = normalizeWidgetLayout([
      { id: "goals", size: "full", visible: true },
      { id: "goals", size: "wide", visible: false },
      { id: "hacker", size: "tile", visible: true },
    ]);
    expect(out.filter((e) => e.id === "goals")).toHaveLength(1);
    expect(out.some((e) => e.id === ("hacker" as never))).toBe(false);
    expect(ids(out)).toEqual(ids(defaultWidgetLayout()));
  });

  it("keeps a user's order, sizes and visibility", () => {
    const custom: WidgetPlacement[] = [
      { id: "quote", size: "full", visible: true },
      { id: "notes", size: "wide", visible: false },
    ];
    const out = normalizeWidgetLayout(custom);
    expect(out[0]).toEqual({ id: "quote", size: "full", visible: true });
    expect(out[1]).toEqual({ id: "notes", size: "wide", visible: false });
    // …and appends everything the layout had never seen.
    expect(out.length).toBe(WIDGET_IDS.length);
    expect(out.some((e) => e.id === "goals")).toBe(true);
  });

  it("snaps an illegal size back to the widget default", () => {
    // "today" only offers wide/full.
    const out = normalizeWidgetLayout([{ id: "today", size: "tile", visible: true }]);
    expect(out.find((e) => e.id === "today")?.size).toBe("wide");
  });
});

describe("visibleWidgets", () => {
  it("hides widgets whose module is switched off", () => {
    const layout = defaultWidgetLayout().map((e) => ({ ...e, visible: true }));
    const shown = ids(visibleWidgets(layout, NO_MODULES));
    expect(shown).not.toContain("expenses");
    expect(shown).not.toContain("focusToday");
    expect(shown).not.toContain("solved");
    expect(shown).not.toContain("momentum");
    expect(shown).not.toContain("weekReview");
    expect(shown).toContain("quote");
  });

  it("keeps aggregate widgets only when at least one contributing module is enabled", () => {
    const layout = defaultWidgetLayout().map((e) => ({ ...e, visible: true }));
    const codingOnly = { ...NO_MODULES, coding: true };
    const shown = ids(visibleWidgets(layout, codingOnly));
    expect(shown).toContain("momentum");
    expect(shown).toContain("weekReview");
    expect(shown).not.toContain("habits");
    expect(shown).not.toContain("today");
  });

  it("neither shows nor offers widgets that were taken off Home", () => {
    const layout = defaultWidgetLayout().map((e) => ({ ...e, visible: true }));
    const offered = availableWidgets(ALL_MODULES).map((def) => def.id);
    for (const id of ["goals", "quickAccess"]) {
      expect(ids(visibleWidgets(layout, ALL_MODULES))).not.toContain(id);
      expect(offered).not.toContain(id);
    }
  });

  it("respects per-widget visibility", () => {
    const layout = setWidgetVisible(defaultWidgetLayout(), "quote", false);
    expect(ids(visibleWidgets(layout, ALL_MODULES))).not.toContain("quote");
  });

  it("keeps the user's order", () => {
    const layout = moveWidget(defaultWidgetLayout(), "quote", 0);
    expect(ids(visibleWidgets(layout, ALL_MODULES))[0]).toBe("quote");
  });
});

describe("setWidgetVisible / setWidgetSize", () => {
  it("toggles visibility without reordering", () => {
    const before = ids(defaultWidgetLayout());
    const after = setWidgetVisible(defaultWidgetLayout(), "notes", false);
    expect(ids(after)).toEqual(before);
    expect(after.find((e) => e.id === "notes")?.visible).toBe(false);
    expect(setWidgetVisible(after, "notes", true).find((e) => e.id === "notes")?.visible).toBe(
      true,
    );
  });

  it("resizes within the allowed sizes only", () => {
    // "notes" offers wide/full and defaults to wide.
    const full = setWidgetSize(defaultWidgetLayout(), "notes", "full");
    expect(full.find((e) => e.id === "notes")?.size).toBe("full");
    const illegal = setWidgetSize(full, "notes", "tile");
    expect(illegal.find((e) => e.id === "notes")?.size).toBe("wide");
  });

  it("cycles sizes", () => {
    expect(nextWidgetSize("notes", "wide")).toBe("full");
    expect(nextWidgetSize("notes", "full")).toBe("wide");
    expect(nextWidgetSize("today", "wide")).toBe("full");
    expect(nextWidgetSize("today", "full")).toBe("wide");
  });
});

describe("moveWidget", () => {
  it("moves to an absolute index and clamps", () => {
    const out = moveWidget(defaultWidgetLayout(), "quote", 0);
    expect(ids(out)[0]).toBe("quote");
    expect(moveWidget(defaultWidgetLayout(), "quote", 999).at(-1)?.id).toBe("quote");
    expect(moveWidget(defaultWidgetLayout(), "quote", -5)[0].id).toBe("quote");
  });

  it("ignores unknown ids", () => {
    const layout = defaultWidgetLayout();
    expect(ids(moveWidget(layout, "nope" as never, 0))).toEqual(ids(layout));
  });
});

describe("applyWidgetOrder", () => {
  it("permutes only the dragged subset, in the slots it already owned", () => {
    const layout = normalizeWidgetLayout([
      { id: "goals", size: "full", visible: true },
      { id: "cgpa", size: "tile", visible: false },
      { id: "notes", size: "wide", visible: true },
      { id: "quote", size: "wide", visible: true },
    ]);
    // goals(0) · cgpa(1, hidden) · notes(2) · quote(3) · …defaults
    const out = applyWidgetOrder(layout, ["quote", "goals", "notes"]);
    expect(ids(out).slice(0, 4)).toEqual(["quote", "cgpa", "goals", "notes"]);
    // Everything outside the dragged subset keeps its slot.
    expect(out.slice(4)).toEqual(layout.slice(4));
    expect(out.length).toBe(layout.length);
  });

  it("is a no-op for a single id or an empty scope", () => {
    const layout = defaultWidgetLayout();
    expect(applyWidgetOrder(layout, ["notes"])).toEqual(layout);
    expect(applyWidgetOrder(layout, [])).toEqual(layout);
  });

  it("ignores ids that are not in the layout", () => {
    const layout = defaultWidgetLayout();
    // "ghost" is dropped, the two real ids still swap cleanly.
    // "goals" and "focusToday" own the first two slots; "ghost" is dropped.
    const out = applyWidgetOrder(layout, ["focusToday", "ghost", "goals"]);
    expect(ids(out).slice(0, 2)).toEqual(["focusToday", "goals"]);
    expect(out.length).toBe(layout.length);
    expect(new Set(ids(out)).size).toBe(out.length);
  });
});

describe("resetWidgetLayout", () => {
  it("restores the shipped dashboard", () => {
    const messed = setWidgetVisible(moveWidget(defaultWidgetLayout(), "notes", 0), "goals", false);
    expect(resetWidgetLayout()).toEqual(defaultWidgetLayout());
    expect(messed).not.toEqual(defaultWidgetLayout());
  });
});
