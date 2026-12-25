import { cn } from "@/lib/utils";
import { haptics } from "@/lib/haptics";
import { sound } from "@/lib/sound";
import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "ghost" | "outline" | "danger";
type Size = "sm" | "md" | "lg";

const VARIANTS: Record<Variant, string> = {
  primary: "gradient-primary border border-transparent hover:bg-primary-glow",
  ghost: "border border-transparent bg-surface-2 text-foreground hover:bg-border",
  outline: "border border-transparent bg-surface-2 text-foreground hover:bg-border",
  danger: "border border-transparent bg-surface-2 text-danger hover:bg-danger/15",
};

export function IconButton({
  className,
  children,
  variant = "ghost",
  size = "md",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
  variant?: Variant;
  size?: Size;
}) {
  const sizes: Record<Size, string> = {
    sm: "h-10 w-10 rounded-md",
    md: "h-11 w-11 rounded-xl",
    lg: "h-12 w-12 rounded-xl",
  };
  return (
    <button
      onClick={(e) => {
        if (!props.disabled) {
          if (variant === "danger") haptics.impact();
          else haptics.tap();
          sound.tap();
        }
        props.onClick?.(e);
      }}
      className={cn(
        "pressable inline-flex items-center justify-center",
        variant === "ghost" && "text-muted-foreground hover:text-foreground",
        sizes[size],
        VARIANTS[variant],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function ActionButton({
  className,
  children,
  variant = "primary",
  size = "md",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
  variant?: Variant;
  size?: Size;
}) {
  const sizes: Record<Size, string> = {
    sm: "h-9 px-3.5 text-[14px] rounded-xl",
    md: "h-11 px-4 text-[14px] rounded-xl",
    lg: "h-12 px-5 text-[14px] rounded-xl",
  };
  return (
    <button
      onClick={(e) => {
        if (!props.disabled) {
          if (variant === "danger") haptics.impact();
          else haptics.tap();
          sound.tap();
        }
        props.onClick?.(e);
      }}
      className={cn(
        "pressable inline-flex items-center justify-center gap-2 font-bold ",
        sizes[size],
        VARIANTS[variant],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

/** Floating action button — flat control in the area colour. */
export function Fab({
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { children: ReactNode }) {
  return (
    <button
      onClick={(e) => {
        if (!props.disabled) {
          haptics.tap();
          sound.tap();
        }
        props.onClick?.(e);
      }}
      className={cn(
        "pressable inline-flex h-12 w-12 items-center justify-center rounded-2xl gradient-primary active:scale-95",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
