/** The flat charcoal canvas behind every screen. */
export function AppBackground() {
  return (
    <div
      className="monograph-background pointer-events-none fixed inset-0 -z-10"
      aria-hidden="true"
    />
  );
}
