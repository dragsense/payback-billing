import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "~/lib/utils";

export type TableShellProps = {
  children: ReactNode;
  className?: string;
};

/** Distance (px) from a side edge where auto-scroll kicks in. */
const EDGE_ZONE = 72;
/** Scroll speed (px per frame) at the very edge; eases to 0 at the zone's inner side. */
const MAX_SPEED = 14;

/**
 * Bordered surface every table version sits in.
 *
 * Only the chrome — no header, body or state handling. Table versions
 * compose it so a border/radius change lands app-wide in one place.
 *
 * When the table overflows horizontally, holding the pointer near the left
 * or right edge scrolls it that way — faster the closer to the edge.
 */
export function TableShell({ children, className }: TableShellProps) {
  const ref = useRef<HTMLDivElement>(null);
  const speed = useRef(0);
  const frame = useRef<number | null>(null);

  const stop = () => {
    speed.current = 0;
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
  };

  const tick = () => {
    const el = ref.current;
    if (!el || speed.current === 0) return stop();
    const before = el.scrollLeft;
    el.scrollLeft += speed.current;
    // Reached the end in this direction — nothing left to scroll.
    if (el.scrollLeft === before) return stop();
    frame.current = requestAnimationFrame(tick);
  };

  const onMouseMove = (event: React.MouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el || el.scrollWidth <= el.clientWidth) return stop();

    const rect = el.getBoundingClientRect();
    const fromLeft = event.clientX - rect.left;
    const fromRight = rect.right - event.clientX;

    let next = 0;
    if (fromRight < EDGE_ZONE) {
      next = Math.ceil(((EDGE_ZONE - fromRight) / EDGE_ZONE) * MAX_SPEED);
    } else if (fromLeft < EDGE_ZONE) {
      next = -Math.ceil(((EDGE_ZONE - fromLeft) / EDGE_ZONE) * MAX_SPEED);
    }

    speed.current = next;
    if (next === 0) return stop();
    if (frame.current === null) frame.current = requestAnimationFrame(tick);
  };

  useEffect(() => stop, []);

  return (
    <div
      ref={ref}
      onMouseMove={onMouseMove}
      onMouseLeave={stop}
      className={cn(
        "w-full overflow-x-auto rounded-xl border border-border/70",
        className,
      )}
    >
      {children}
    </div>
  );
}
