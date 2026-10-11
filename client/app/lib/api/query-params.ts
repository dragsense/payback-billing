/**
 * Build URLSearchParams from a plain object (nested objects JSON-stringified).
 */
export function generateQueryParams(
  params: URLSearchParams,
  source: Record<string, unknown>,
): void {
  for (const [key, value] of Object.entries(source)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item === undefined || item === null) continue;
        params.append(key, String(item));
      }
      continue;
    }
    if (typeof value === "object") {
      params.set(key, JSON.stringify(value));
      continue;
    }
    params.set(key, String(value));
  }
}

/**
 * The listed keys of `params` that are set — blanks and nulls left out. How a
 * list op passes its filter bar's values on to the service.
 */
export function pickDefined(
  params: Record<string, unknown>,
  keys: readonly string[],
): Record<string, never> {
  const out: Record<string, unknown> = {};
  for (const key of keys) {
    const value = params[key];
    if (value !== undefined && value !== null && value !== "") out[key] = value;
  }
  return out as Record<string, never>;
}

export function toQueryString(source?: Record<string, unknown>): string {
  if (!source) return "";
  const params = new URLSearchParams();
  generateQueryParams(params, source);
  const q = params.toString();
  return q ? `?${q}` : "";
}
