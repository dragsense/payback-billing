import { toQueryString } from "./query-params";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export type THttpMethod = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

export const API_BASE_URL = (
  import.meta.env.VITE_API_URL ?? "/server"
).replace(/\/$/, "");

export async function apiRequest<T>(
  path: string,
  method: THttpMethod = "GET",
  body?: unknown,
): Promise<T> {
  const suffix = path.startsWith("/") ? path : `/${path}`;
  const res = await fetch(`${API_BASE_URL}${suffix}`, {
    method,
    headers: {
      Accept: "application/json",
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let parsed: unknown = text;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }
  if (!res.ok) {
    const msg =
      typeof parsed === "object" &&
      parsed &&
      "message" in parsed &&
      typeof (parsed as { message: unknown }).message === "string"
        ? (parsed as { message: string }).message
        : `API ${res.status} ${method} ${path}`;
    throw new ApiError(msg, res.status, parsed);
  }
  return parsed as T;
}

export function buildApiUrl(
  apiPath: string,
  opts?: {
    path?: string;
    query?: Record<string, unknown>;
  },
): string {
  const extra = opts?.path
    ? opts.path.startsWith("/")
      ? opts.path
      : `/${opts.path}`
    : "";
  return `${apiPath}${extra}${toQueryString(opts?.query)}`;
}
