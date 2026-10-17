import type { ReactNode } from "react";

/** A detail-page section title, with that section's own edit actions on the right. */
export function SectionHeading({
  title,
  action,
}: {
  title: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
        {title}
      </h2>
      {action ? <div className="flex flex-wrap gap-2">{action}</div> : null}
    </div>
  );
}
