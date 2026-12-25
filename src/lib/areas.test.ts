import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { areaForPath } from "./areas";
import { MODULE_CATALOG } from "./modules";

describe("areas", () => {
  it("keeps detail pages in their section's area", () => {
    expect(areaForPath("/")).toBe("home");
    expect(areaForPath("/learn/r1/t1")).toBe("learn");
  });

  it("has a distinct colour for every module", () => {
    const css = readFileSync("src/styles.css", "utf8");
    const colours = MODULE_CATALOG.map(({ route }) =>
      css
        .match(new RegExp(`\\[data-area="${areaForPath(route)}"\\] \\{\\s*--area: (#\\w+)`))
        ?.at(1),
    );
    expect(colours.every(Boolean)).toBe(true);
    expect(new Set(colours).size).toBe(MODULE_CATALOG.length);
  });
});
