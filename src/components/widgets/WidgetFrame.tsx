import type { ReactNode } from "react";
import { Link, type LinkProps } from "@tanstack/react-router";
import { ArrowUpRight, Maximize2, Minimize2, X } from "lucide-react";
import { Card } from "@/components/ui/primitives";
import { DragHandle, type HandleProps } from "@/components/common/DragSortList";
import { WIDGET_SPAN_CLASS, type WidgetSize } from "@/lib/widgets";
import { haptics } from "@/lib/haptics";
import { sound } from "@/lib/sound";
import { cn } from "@/lib/utils";

/**
 * Shared chrome for every dashboard widget.
 *
 * The outer element is the drag slot (it carries the grid span, the node ref
 * and the pointer handlers); the card inside owns the visual treatment. In
 * customize mode the frame grows a control rail — grip, resize, hide — and a
 * dashed outline so it's obvious the grid is editable.
 */
export type WidgetFrameProps = {
  size: WidgetSize;
  title?: string;
  icon?: ReactNode;
  /** Optional chip/link rendered on the right of the header. */
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  /** Editing mode: shows the drag grip + resize/hide controls. */
  customizing?: boolean;
  dragging?: boolean;
  /** Some widget in the grid is being dragged — freezes the idle jiggle. */
  sorting?: boolean;
  handleProps?: HandleProps;
  setNodeRef?: (el: HTMLDivElement | null) => void;
  rowProps?: {
    onPointerDown: (event: React.PointerEvent<HTMLElement>) => void;
    "data-sort-row": string;
  };
  onHide?: () => void;
  onResize?: () => void;
  /** Section whose colour this widget uses. */
  area?: string;
  /** Fill the whole tile with that colour. */
  solid?: boolean;
};

export function WidgetFrame({
  size,
  title,
  icon,
  action,
  children,
  className,
  bodyClassName,
  customizing = false,
  dragging = false,
  sorting = false,
  handleProps,
  setNodeRef,
  rowProps,
  onHide,
  onResize,
  area,
  solid = false,
}: WidgetFrameProps) {
  const wide = size !== "tile";
  return (
    <div
      ref={setNodeRef}
      {...rowProps}
      className={cn(
        "relative min-w-0",
        WIDGET_SPAN_CLASS[size],
        dragging && "z-30",
        customizing && !dragging && "z-10",
        // The idle "these are editable" jiggle — frozen while anything drags,
        // because a CSS animation would override the inline drag transforms.
        customizing && !dragging && !sorting && "widget-jiggle",
      )}
    >
      <Card
        data-area={area}
        className={cn(
          "group/widget relative flex h-full flex-col overflow-hidden p-4",
          "transition-[border-color,transform] duration-300 ease-[var(--ease-out-soft)]",
          "motion-safe:[@media(hover:hover)_and_(pointer:fine)]:hover:-translate-y-px",
          solid && "block-solid",
          dragging &&
            "border-[color-mix(in_oklab,var(--primary)_45%,transparent)] shadow-[0_30px_60px_-26px_rgba(29,31,78,0.5)] ring-1 ring-[color-mix(in_oklab,var(--primary)_35%,transparent)]",
          customizing &&
            !dragging &&
            "border-dashed border-[color-mix(in_oklab,var(--primary)_28%,transparent)]",
          className,
        )}
      >
        {title || customizing ? (
          <div className="relative mb-3 flex items-center gap-2">
            {icon && (wide || (!action && !customizing)) ? (
              <span className="shrink-0 text-primary">{icon}</span>
            ) : null}
            {title ? (
              <h3 className="min-w-0 flex-1 truncate text-[14px] font-bold tracking-[-0.01em] text-foreground">
                {title}
              </h3>
            ) : (
              <span className="flex-1" />
            )}
            {!customizing && action ? <span className="shrink-0">{action}</span> : null}

            {customizing ? (
              <div className="flex shrink-0 items-center gap-0.5" data-no-drag>
                {onResize ? (
                  <button
                    type="button"
                    onClick={() => {
                      haptics.selection();
                      sound.select();
                      onResize();
                    }}
                    aria-label={
                      wide ? `Make ${title ?? "widget"} smaller` : `Make ${title ?? "widget"} wider`
                    }
                    title={wide ? "Smaller" : "Wider"}
                    className="pressable flex h-7 w-7 items-center justify-center rounded-md bg-surface-2 text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {wide ? (
                      <Minimize2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                    ) : (
                      <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                    )}
                  </button>
                ) : null}
                {onHide ? (
                  <button
                    type="button"
                    onClick={() => {
                      haptics.impact();
                      sound.close();
                      onHide();
                    }}
                    aria-label={`Remove ${title ?? "widget"} from the dashboard`}
                    title="Remove"
                    className="pressable flex h-7 w-7 items-center justify-center rounded-md bg-surface-2 text-muted-foreground transition-colors hover:border-danger/40 hover:text-danger"
                  >
                    <X className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </button>
                ) : null}
                {handleProps ? <DragHandle {...handleProps} active={dragging} /> : null}
              </div>
            ) : null}
          </div>
        ) : null}

        <div className={cn("relative min-w-0 flex-1", bodyClassName)}>{children}</div>
      </Card>
    </div>
  );
}

/** The corner arrow that opens a widget's section. */
export function WidgetLink({ to, label }: { to: LinkProps["to"]; label: string }) {
  return (
    <Link
      to={to}
      aria-label={label}
      className="focus-ring relative -mr-1 -mt-1 flex h-8 w-8 items-center justify-center rounded-full bg-surface-2 text-foreground transition-colors after:absolute after:-inset-1.5 hover:bg-border"
    >
      <ArrowUpRight className="h-4 w-4" strokeWidth={2.25} />
    </Link>
  );
}

/** Big number + unit + optional footnote — the tile rhythm used everywhere. */
export function StatValue({
  value,
  unit,
  footnote,
  className,
}: {
  value: ReactNode;
  unit?: string;
  footnote?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <div className="flex min-w-0 items-baseline gap-1.5">
        <span className="truncate text-[40px] font-extrabold leading-none tracking-[-0.05em] text-foreground">
          {value}
        </span>
        {unit ? (
          <span className="text-[14px] font-semibold text-muted-foreground">{unit}</span>
        ) : null}
      </div>
      {footnote ? (
        <div className="mt-2 text-[13px] font-medium text-muted-foreground">{footnote}</div>
      ) : null}
    </div>
  );
}

/**
 * Props every widget receives from the grid: its size plus the drag/customize
 * chrome that `WidgetFrame` forwards to the sortable row.
 */
export type WidgetChromeProps = Pick<
  WidgetFrameProps,
  | "customizing"
  | "dragging"
  | "sorting"
  | "handleProps"
  | "setNodeRef"
  | "rowProps"
  | "onHide"
  | "onResize"
>;

export type WidgetProps = WidgetChromeProps & { size: WidgetSize };
