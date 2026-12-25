import { forwardRef, type InputHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/**
 * Global autofill suppression props applied to every reusable input.
 * Exported so bare <input> / <textarea> elsewhere can spread it.
 */
export const NO_AUTOFILL_PROPS = {
  autoComplete: "off",
  autoCorrect: "off",
  autoCapitalize: "off",
  spellCheck: false,
  "data-form-type": "other",
  "data-lpignore": "true",
  "data-1p-ignore": "",
  "data-bwignore": "true",
} as const;

const FIELD_BASE =
  "w-full min-w-0 rounded-xl border border-transparent bg-surface-2 px-3.5 text-[15px] text-foreground placeholder:text-muted-foreground outline-none transition-colors focus:border-primary disabled:cursor-not-allowed disabled:opacity-50";

/**
 * autoFocus only gets honoured on precise-pointer (desktop-class) devices.
 * On touch devices an auto-focused field pops the on-screen keyboard while
 * the sheet is still animating in, and the viewport resizes underneath it —
 * a visible layout thrash on every sheet open. There the keyboard opens on
 * the user's deliberate tap instead, which is standard mobile behaviour.
 */
function autofocusAllowed(requested: boolean | undefined): boolean | undefined {
  if (!requested) return undefined;
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return undefined;
  }
  return window.matchMedia("(pointer: fine)").matches ? true : undefined;
}

export const TextField = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function TextField({ className, type, autoFocus, ...props }, ref) {
    return (
      <input
        ref={ref}
        type={type ?? "text"}
        {...NO_AUTOFILL_PROPS}
        {...props}
        autoFocus={autofocusAllowed(autoFocus)}
        className={cn(FIELD_BASE, "h-11", className)}
      />
    );
  },
);

export const TextArea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement>
>(function TextArea({ className, autoFocus, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      {...NO_AUTOFILL_PROPS}
      {...props}
      autoFocus={autofocusAllowed(autoFocus)}
      className={cn(FIELD_BASE, "resize-none py-3 leading-relaxed", className)}
    />
  );
});
