// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nativeSystemDark } from "@/lib/native/bridge";
import { APPEARANCE_INIT_SCRIPT } from "@/hooks/use-theme";
import { migrate } from "./migrations";
import { createInitialData } from "./seed";
import { resolveTheme, SYSTEM_DARK_KEY, SYSTEM_THEME_EVENT, watchSystemDark } from "./theme";

vi.mock("@/lib/native/bridge", async (original) => ({
  ...(await original<typeof import("@/lib/native/bridge")>()),
  nativeSystemDark: vi.fn(async () => null),
}));

beforeEach(() => window.localStorage.clear());
afterEach(() => vi.mocked(nativeSystemDark).mockResolvedValue(null));

describe("theme", () => {
  it("only follows the phone when asked to", () => {
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
  });

  it("stays light for existing workspaces and repairs unknown values", () => {
    const old = createInitialData() as unknown as { preferences: Record<string, unknown> };
    delete old.preferences.appearance;
    expect(migrate(old).preferences.appearance).toBe("light");
    old.preferences.appearance = "sepia";
    expect(migrate(old).preferences.appearance).toBe("light");
    old.preferences.appearance = "dark";
    expect(migrate(old).preferences.appearance).toBe("dark");
  });

  it("uses Android's answer, follows its changes, and stops when told", async () => {
    vi.mocked(nativeSystemDark).mockResolvedValue(true);
    const seen: boolean[] = [];
    const stop = watchSystemDark((dark) => seen.push(dark));
    await vi.waitFor(() => expect(seen.at(-1)).toBe(true));
    expect(window.localStorage.getItem(SYSTEM_DARK_KEY)).toBe("1");
    window.dispatchEvent(new CustomEvent(SYSTEM_THEME_EVENT, { detail: false }));
    expect(seen.at(-1)).toBe(false);
    stop();
    window.dispatchEvent(new CustomEvent(SYSTEM_THEME_EVENT, { detail: true }));
    expect(seen.at(-1)).toBe(false);
  });

  it.each([
    ["dark", null, "dark"],
    ["light", "1", "light"],
    ["system", "1", "dark"],
    ["system", "0", "light"],
  ])("sets the theme before first paint (%s, phone %s)", (appearance, system, expected) => {
    window.localStorage.setItem(
      "skillsync:data:v1",
      JSON.stringify({ state: { preferences: { appearance } } }),
    );
    if (system) window.localStorage.setItem(SYSTEM_DARK_KEY, system);
    new Function(APPEARANCE_INIT_SCRIPT)();
    expect(document.documentElement.dataset.theme).toBe(expected);
  });
});
