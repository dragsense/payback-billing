import axios, {
  AxiosError,
  AxiosHeaders,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from "axios";
import { decryptionService } from "../encryption/decryption.service";
import { toQueryString } from "./query-params";

import { getAppConfig } from "~/config";

export const API_BASE_URL = getAppConfig().apiUrl;

export type THttpMethod = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

const REQUEST_TIMEOUT_MS = 20_000;

/** In-memory CSRF token (pairs with HttpOnly `csrf_token` cookie). */
let csrfToken: string | null = null;
/** Shared in-flight fetch so concurrent requests don't double-hit `/auth/csrf`. */
let csrfPromise: Promise<string | null> | null = null;

export function getCsrfToken(): string | null {
  return csrfToken;
}

export function setCsrfToken(token: string | null): void {
  csrfToken = token;
  if (token === null) csrfPromise = null;
}

type RetryConfig = InternalAxiosRequestConfig & {
  _retry?: boolean;
};

type ApiErrorPayload = {
  message?: string | string[];
  error?: { message?: string } | string;
};

type QueueEntry = {
  resolve: () => void;
  reject: (reason?: unknown) => void;
};

let isRefreshing = false;
let failedQueue: QueueEntry[] = [];
let refreshUnavailable = false;

export function markRefreshUnavailable(): void {
  refreshUnavailable = true;
}

export function clearRefreshUnavailable(): void {
  refreshUnavailable = false;
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: REQUEST_TIMEOUT_MS,
});

/** Internal only — csrf + refresh must not re-enter the 401 interceptor. */
const refreshApi = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: REQUEST_TIMEOUT_MS,
});

/** e.g. `Asia/Karachi`; null where Intl can't tell (SSR, very old browsers). */
function browserTimezone(): string | null {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch {
    return null;
  }
}

function applyCommonHeaders(config: InternalAxiosRequestConfig): void {
  const headers = AxiosHeaders.from(config.headers);
  const csrf = getCsrfToken();
  if (csrf) headers.set("X-CSRF-Token", csrf);

  // The browser's IANA zone on every call — the server reads it with
  // `@Timezone()` instead of forms asking for it.
  const timezone = browserTimezone();
  if (timezone) headers.set("X-Timezone", timezone);

  const method = (config.method ?? "get").toUpperCase();
  if (
    (method === "POST" ||
      method === "PUT" ||
      method === "PATCH" ||
      method === "DELETE") &&
    !headers.get("Idempotency-Key")
  ) {
    headers.set(
      "Idempotency-Key",
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    );
  }

  config.headers = headers;
}

api.interceptors.request.use(async (config) => {
  await ensureCsrfToken();
  applyCommonHeaders(config);
  return config;
});

refreshApi.interceptors.request.use((config) => {
  applyCommonHeaders(config);
  return config;
});

export async function ensureCsrfToken(): Promise<string | null> {
  const existing = getCsrfToken();
  if (existing) return existing;
  if (csrfPromise) return csrfPromise;

  csrfPromise = (async () => {
    try {
      const { data } = await refreshApi.get<{ csrfToken?: string }>("/auth/csrf");
      if (typeof data?.csrfToken === "string") {
        setCsrfToken(data.csrfToken);
        return data.csrfToken;
      }
    } catch {
      /* CSRF optional when CSRF_ENABLED=false */
    }
    return getCsrfToken();
  })().finally(() => {
    csrfPromise = null;
  });

  return csrfPromise;
}

function processQueue(error: unknown): void {
  for (const entry of failedQueue) {
    if (error) entry.reject(error);
    else entry.resolve();
  }
  failedQueue = [];
}

/**
 * Fired when the API rejects a request because the user's business portal
 * is closed (`BusinessAccessGuard`) — the portal guard listens and swaps the
 * app for the "business not active" screen.
 */
export const PORTAL_INACTIVE_EVENT = "payback:portal-inactive";

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiErrorPayload>) => {
    const original = error.config as RetryConfig | undefined;

    if (
      error.response?.status === 403 &&
      (error.response.data as { code?: string } | undefined)?.code ===
        "BUSINESS_PORTAL_INACTIVE" &&
      typeof window !== "undefined"
    ) {
      window.dispatchEvent(new Event(PORTAL_INACTIVE_EVENT));
    }

    if (
      error.response?.status !== 401 ||
      !original ||
      original._retry ||
      refreshUnavailable ||
      // Its 401 is about the link token, not the session — a refresh cannot
      // fix it and would only replace the real error with its own.
      original.url?.includes("/auth/impersonate/exchange")
    ) {
      return Promise.reject(error);
    }

    if (isRefreshing) {
      try {
        await new Promise<void>((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        });
        original._retry = true;
        return api(original);
      } catch (queueError) {
        return Promise.reject(queueError);
      }
    }

    original._retry = true;
    isRefreshing = true;

    try {
      await ensureCsrfToken();
      await refreshApi.post("/auth/refresh", {});
      clearRefreshUnavailable();
      processQueue(null);
      return api(original);
    } catch (refreshError) {
      markRefreshUnavailable();
      processQueue(refreshError);
      return Promise.reject(refreshError);
    } finally {
      isRefreshing = false;
    }
  },
);

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

function toApiError(error: unknown): Error {
  if (!axios.isAxiosError<ApiErrorPayload>(error)) {
    return error instanceof Error ? error : new Error("Something went wrong");
  }
  const status = error.response?.status;
  const payload = error.response?.data;
  const raw =
    payload?.message ??
    (typeof payload?.error === "string"
      ? payload.error
      : payload?.error?.message);
  const message = Array.isArray(raw)
    ? raw.join(", ")
    : raw || error.message || "Something went wrong";
  return new ApiError(message, status);
}

export async function apiRequest<T>(
  path: string,
  methodOrOptions: THttpMethod | AxiosRequestConfig = "GET",
  body?: unknown,
): Promise<T> {
  const requestConfig: AxiosRequestConfig =
    typeof methodOrOptions === "string"
      ? { method: methodOrOptions, data: body }
      : methodOrOptions;

  try {
    const response = await api.request<T>({
      url: path,
      ...requestConfig,
    });
    if (response.status === 204) return null as T;
    return (await decryptionService.decryptResponse(response.data)) as T;
  } catch (error) {
    throw toApiError(error);
  }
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
