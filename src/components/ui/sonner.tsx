import { Toaster as Sonner } from "sonner";
import { useOverlayOpen } from "@/hooks/use-keyboard-inset";

/**
 * Messages appear above the navigation bar, where a thumb can reach "Undo".
 * While a sheet is open they move to the top, clear of its buttons.
 * The look lives in styles.css under `.toaster`.
 */
export function Toaster() {
  const overlayOpen = useOverlayOpen();
  const offset = {
    top: "calc(var(--safe-top) + 12px)",
    bottom: "calc(max(var(--safe-bottom), 10px) + 92px)",
    left: 12,
    right: 12,
  };
  return (
    <Sonner
      className="toaster"
      position={overlayOpen ? "top-center" : "bottom-center"}
      offset={offset}
      mobileOffset={offset}
      visibleToasts={2}
    />
  );
}
