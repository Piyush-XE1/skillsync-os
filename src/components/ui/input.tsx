import { cn } from "@/lib/utils";

/**
 * Dependency-free styled text input (shadcn-style API, SkillSync styling).
 */
export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "h-11 w-full rounded-xl border border-transparent bg-surface-2-2 px-3.5 text-[15px] text-foreground placeholder:text-muted-foreground/70 outline-none transition-colors focus:border-[color-mix(in_oklab,var(--primary)_45%,transparent)] disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}
