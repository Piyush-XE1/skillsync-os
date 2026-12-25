import { cn } from "@/lib/utils";
import { haptics } from "@/lib/haptics";
import { sound } from "@/lib/sound";

/** On/off switch. Native button and switch semantics; drawn by `.switch`. */
export function Toggle({
  on,
  onChange,
  label,
  disabled = false,
  className,
}: {
  on: boolean;
  onChange: (value: boolean) => void;
  /** Accessible setting name. The current state is supplied by aria-checked. */
  label: string;
  disabled?: boolean;
  className?: string;
}) {
  const state = on ? "on" : "off";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      data-state={state}
      title={`${label}: ${state}`}
      onClick={() => {
        const next = !on;
        haptics.toggle(next);
        sound.toggle();
        onChange(next);
      }}
      className={cn("switch", className)}
    />
  );
}
