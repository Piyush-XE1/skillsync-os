import { cn } from "@/lib/utils";
import { useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from "react";

export function Card({
  className,
  children,
  elevated = false,
  interactive = false,
  ...props
}: HTMLAttributes<HTMLDivElement> & {
  children?: ReactNode;
  /** Higher elevation surface for floating / primary panels */
  elevated?: boolean;
  /** Adds press feedback for tappable cards */
  interactive?: boolean;
}) {
  return (
    <div
      className={cn(
        elevated ? "card-elevated" : "card-surface",
        "p-5 transition-[background-color,border-color] duration-200 ease-[var(--ease-out-soft)]",
        interactive &&
          "pressable cursor-pointer active:bg-surface-2 [@media(hover:hover)_and_(pointer:fine)]:hover:border-[color-mix(in_oklab,var(--primary)_38%,var(--border))] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-surface",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function SectionHeader({
  title,
  action,
  className,
}: {
  title: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex min-h-8 items-center justify-between gap-4 px-1", className)}>
      <h2 className="editorial-section-title min-w-0 truncate text-foreground">{title}</h2>
      {action ? (
        <span className="shrink-0 text-[13px] font-medium text-muted-foreground">{action}</span>
      ) : null}
    </div>
  );
}

export function Button({
  variant = "default",
  size = "default",
  className,
  type = "button",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "default" | "outline" | "ghost" | "danger";
  size?: "default" | "sm" | "icon";
}) {
  const variants: Record<string, string> = {
    default: "gradient-primary border border-transparent hover:bg-primary-glow",
    outline: "border border-transparent bg-surface-2 text-foreground hover:bg-border",
    ghost: "border border-transparent text-foreground hover:bg-surface-2",
    danger: "border border-transparent bg-danger/12 text-danger hover:bg-danger/15",
  };
  const sizes: Record<string, string> = {
    default: "h-11 px-5 text-[14px]",
    sm: "h-9 px-3.5 text-[13px]",
    icon: "h-11 w-11",
  };
  return (
    <button
      type={type}
      className={cn(
        "pressable inline-flex shrink-0 items-center justify-center gap-2 rounded-xl font-bold tracking-[-0.01em] transition-colors duration-200 ease-[var(--ease-out-soft)] disabled:pointer-events-none disabled:opacity-50",
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  );
}

export function Chip({
  children,
  tone = "default",
  className,
}: {
  children: ReactNode;
  tone?: "default" | "primary" | "success" | "warning" | "danger" | "info";
  className?: string;
}) {
  const tones: Record<string, string> = {
    default: "bg-surface-2 text-muted-foreground",
    primary: "bg-primary/18 text-primary-glow",
    success: "bg-success/15 text-success",
    warning: "bg-warning/15 text-warning",
    danger: "bg-danger/15 text-danger",
    info: "bg-info/15 text-info",
  };
  return (
    <span
      className={cn(
        "font-numerical inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-semibold",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function ProgressBar({
  value,
  className,
  tone = "primary",
}: {
  value: number;
  className?: string;
  tone?: "primary" | "muted" | "gradient" | "success" | "warning" | "danger";
}) {
  const fill =
    tone === "gradient" || tone === "primary"
      ? "gradient-primary"
      : tone === "muted"
        ? "bg-foreground/40"
        : tone === "success"
          ? "bg-success"
          : tone === "warning"
            ? "bg-warning"
            : "bg-danger";
  const pct = Math.min(100, Math.max(0, value));
  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn("h-2 w-full overflow-hidden rounded-full bg-foreground/[0.12]", className)}
    >
      <div
        className={cn(
          "h-full rounded-full transition-[width] duration-700 ease-[var(--ease-out-soft)]",
          fill,
        )}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

/** Animated circular progress ring with gradient stroke. */
export function CircularProgress({
  value,
  size = 96,
  stroke = 8,
  label,
  sublabel,
  className,
}: {
  value: number;
  size?: number;
  stroke?: number;
  label?: ReactNode;
  sublabel?: ReactNode;
  className?: string;
}) {
  const pct = Math.min(100, Math.max(0, value));
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const t = window.setTimeout(() => setShown(pct), 60);
    return () => window.clearTimeout(t);
  }, [pct]);

  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const id = `cp-${size}-${stroke}`;

  return (
    <div className={cn("relative shrink-0", className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--primary)" />
            <stop offset="100%" stopColor="var(--secondary)" />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="color-mix(in oklab, var(--foreground) 10%, transparent)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={`url(#${id})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (c * shown) / 100}
          style={{ transition: "stroke-dashoffset 900ms var(--ease-out-soft)" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        {label ? (
          <span className="font-numerical text-[20px] font-extrabold leading-none tracking-[-0.04em] text-foreground">
            {label}
          </span>
        ) : null}
        {sublabel ? (
          <span className="mt-1 text-[12px] font-medium text-muted-foreground">{sublabel}</span>
        ) : null}
      </div>
    </div>
  );
}

/** Smoothly counts up to `value` on mount / change. */
export function CountUp({
  value,
  duration = 700,
  decimals = 0,
  prefix = "",
  suffix = "",
  className,
}: {
  value: number;
  duration?: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}) {
  const [display, setDisplay] = useState(0);
  const from = useRef(0);

  useEffect(() => {
    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      from.current = value;
      setDisplay(value);
      return;
    }
    const start = performance.now();
    const initial = from.current;
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(initial + (value - initial) * eased);
      if (t < 1) raf = requestAnimationFrame(tick);
      else from.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);

  return (
    <span className={cn("font-numerical tabular-nums", className)}>
      {prefix}
      {display.toFixed(decimals)}
      {suffix}
    </span>
  );
}
