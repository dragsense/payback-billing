import { EActivityStatus } from "@payback-billing/contracts";

/** `QUEUE_CREATE` → `Queue Create`. */
export function formatActivityType(type: string) {
  return type
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export const ACTIVITY_STATUS_VARIANT: Record<
  EActivityStatus,
  "success" | "destructive" | "warning"
> = {
  [EActivityStatus.SUCCESS]: "success",
  [EActivityStatus.FAILED]: "destructive",
  [EActivityStatus.PENDING]: "warning",
};
