/** SkillSync OS mark: four areas of colour that make up one tile. */
export const MARK_VIEWBOX = "0 0 120 120";

export function SkillSyncLogo({
  size = 128,
  className,
}: {
  size?: number;
  className?: string;
  /** Retained for call-site compatibility; the mark never glows. */
  glow?: boolean;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox={MARK_VIEWBOX}
      role="img"
      aria-label="SkillSync OS"
      className={className}
    >
      <path d="M34 8h23v49H8V34A26 26 0 0 1 34 8Z" fill="#ff8f5e" />
      <circle cx="87.5" cy="32.5" r="24.5" fill="#ffd34e" />
      <circle cx="32.5" cy="87.5" r="24.5" fill="#78bfff" />
      <path d="M63 63h49v23a26 26 0 0 1-26 26H63Z" fill="#8edb78" />
    </svg>
  );
}

export default SkillSyncLogo;
