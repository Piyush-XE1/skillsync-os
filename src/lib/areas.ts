/**
 * An "area" is one part of the app with its own colour. The names match the
 * `[data-area]` rules in styles.css; anything without a rule uses the neutral
 * ivory default.
 */
export function areaForPath(pathname: string): string {
  return pathname.split("/")[1] || "home";
}
