import { EDataImportFieldType } from "@payback-billing/contracts";
import type { TImportFieldDef } from "../data-import.types";

const pad = (value: number) => String(value).padStart(2, "0");

/** A cell as text, the way it reads in the sheet. Blank is `null`. */
export function toText(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) {
    return `${value.getUTCFullYear()}-${pad(value.getUTCMonth() + 1)}-${pad(value.getUTCDate())}`;
  }
  return String(value).trim() || null;
}

function toNumber(value: unknown, label: string): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  const text = toText(value);
  if (text === null) return null;
  // "1,250.50", "Rs 1250", "17%" — the figure, without its dressing.
  const cleaned = text.replace(/[,\s]/g, "").replace(/^[^\d.-]+|[^\d.]+$/g, "");
  if (!/^-?\d*\.?\d+$/.test(cleaned)) {
    throw new Error(`"${label}" must be a number — got "${text}"`);
  }
  return Number(cleaned);
}

function toDate(value: unknown, label: string): Date | null {
  if (value instanceof Date) return value;
  // Excel's own date serial, where the cell was left unformatted.
  if (typeof value === "number") {
    return new Date(Math.round((value - 25569) * 86400 * 1000));
  }
  const text = toText(value);
  if (text === null) return null;

  // Day first, as dates are written here: 31/12/2025, 31-12-2025.
  const dayFirst = text.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  const parsed = dayFirst
    ? new Date(Date.UTC(+dayFirst[3], +dayFirst[2] - 1, +dayFirst[1]))
    : new Date(text);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`"${label}" must be a date — got "${text}"`);
  }
  return parsed;
}

const TRUE = ["true", "yes", "y", "1", "active", "on"];
const FALSE = ["false", "no", "n", "0", "inactive", "off"];

function toBoolean(value: unknown, label: string): boolean | null {
  if (typeof value === "boolean") return value;
  const text = toText(value)?.toLowerCase() ?? null;
  if (text === null) return null;
  if (TRUE.includes(text)) return true;
  if (FALSE.includes(text)) return false;
  throw new Error(`"${label}" must be yes or no — got "${text}"`);
}

/** Reads a cell as its field's type. Throws, naming the column, when it can't. */
export function coerce(field: TImportFieldDef, value: unknown): unknown {
  switch (field.type) {
    case EDataImportFieldType.NUMBER:
      return toNumber(value, field.label);
    case EDataImportFieldType.DATE:
      return toDate(value, field.label);
    case EDataImportFieldType.BOOLEAN:
      return toBoolean(value, field.label);
    default:
      return toText(value);
  }
}

const normalise = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "");

/**
 * The mapping offered before the user touches it: each field takes the sheet
 * heading that reads like its key, its label or one of its aliases.
 */
export function suggestMapping(
  fields: TImportFieldDef[],
  headers: string[],
): Record<string, string | null> {
  const taken = new Set<string>();
  const mapping: Record<string, string | null> = {};
  for (const field of fields) {
    const names = [field.key, field.label, ...(field.aliases ?? [])].map(normalise);
    const match = headers.find(
      (header) => !taken.has(header) && names.includes(normalise(header)),
    );
    if (match) taken.add(match);
    mapping[field.key] = match ?? null;
  }
  return mapping;
}

/** A thrown value as one line a user can act on — a Zod error names its fields. */
export function errorMessage(error: unknown): string {
  const issues = (error as { issues?: { path: unknown[]; message: string }[] })
    ?.issues;
  if (Array.isArray(issues) && issues.length) {
    return issues
      .map((issue) =>
        issue.path.length
          ? `${issue.path.join(".")}: ${issue.message}`
          : issue.message,
      )
      .join("; ");
  }
  return error instanceof Error ? error.message : String(error);
}
