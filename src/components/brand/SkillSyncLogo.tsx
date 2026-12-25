/** The two hooks of the SkillSync mark. Each is the other turned half a circle. */
export const MARK_VIEWBOX = "0 0 120 120";
export const MARK_TOP =
  "M60 10h37.5a12.5 12.5 0 0 1 0 25H60a12.5 12.5 0 0 0 0 25v25a37.5 37.5 0 0 1 0-75Z";
export const MARK_BOTTOM =
  "M60 110H22.5a12.5 12.5 0 0 1 0-25H60a12.5 12.5 0 0 0 0-25V35a37.5 37.5 0 0 1 0 75Z";

/** The bare mark, for cobalt backgrounds. The halves carry classes to animate. */
export function SkillSyncMark({ size = 96, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox={MARK_VIEWBOX} aria-hidden className={className}>
      <path className="mark-top" d={MARK_TOP} fill="#ffffff" />
      <path className="mark-bottom" d={MARK_BOTTOM} fill="#ffd23f" />
    </svg>
  );
}

/** The app-icon version: the mark on its cobalt tile. */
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
      <rect width="120" height="120" rx="32" fill="#3346ff" />
      <g transform="translate(24 24) scale(0.6)">
        <path d={MARK_TOP} fill="#ffffff" />
        <path d={MARK_BOTTOM} fill="#ffd23f" />
      </g>
    </svg>
  );
}

export default SkillSyncLogo;
