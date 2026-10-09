/** `YYYY-MM-DD` → local-midnight `Date`, for date pickers bound to a date-only query param. */
export function toDateOnly(value: string | undefined): Date | undefined {
  if (!value) return undefined;
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

/** Local `Date` → `YYYY-MM-DD`, the inverse of `toDateOnly`. */
export function toDateOnlyString(date: Date | undefined): string | undefined {
  if (!date) return undefined;
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
