import type {
  IMessageResponse,
  IPaginatedResponse,
} from "@payback-billing/contracts";
import { apiRequest, buildApiUrl } from "./http";

export type TListQueryParams = {
  page?: number;
  limit?: number;
} & Record<string, unknown>;

/** Flat paginated envelope (`IPaginatedResponse`). */
export type TPaginatedResponse<T> = IPaginatedResponse<T>;

/**
 * Generic base service for a resource root (`this.apiPath`).
 * Extra URL is `path` (anything: `/12`, `/me`, `/login`) — not an assumed id.
 *
 * @example
 * class HealthService extends BaseService<IHealth> {
 *   constructor() { super("/health"); }
 * }
 * export const healthApi = new HealthService();
 */
export class BaseService<
  TEntity,
  TCreateData extends Record<string, unknown> = Record<string, unknown>,
  TUpdateData extends Record<string, unknown> = Record<string, unknown>,
> {
  protected apiPath: string;

  constructor(apiPath: string) {
    this.apiPath = apiPath.startsWith("/") ? apiPath : `/${apiPath}`;
  }

  /** Paginated list (`GET /resource?page&limit…`). */
  get<TResponse = TEntity>(params: TListQueryParams = {}, path?: string) {
    const url = buildApiUrl(this.apiPath, { path, query: params });
    return apiRequest<TPaginatedResponse<TResponse>>(url, "GET");
  }

  /** Full list without assuming pagination shape. */
  getAll<TResponse = TEntity>(
    params?: Record<string, unknown>,
    path?: string,
  ) {
    const url = buildApiUrl(this.apiPath, { path, query: params });
    return apiRequest<TResponse[]>(url, "GET");
  }

  /** GET one (resource root, or `path` appended). */
  getSingle<TResponse = TEntity>(
    queryParams?: Record<string, unknown>,
    path?: string,
  ) {
    const url = buildApiUrl(this.apiPath, { path, query: queryParams });
    return apiRequest<TResponse>(url, "GET");
  }

  /** Create. */
  post<TResponse = TEntity>(
    data: TCreateData | TUpdateData,
    queryParams?: Record<string, unknown>,
    path?: string,
  ) {
    const url = buildApiUrl(this.apiPath, { path, query: queryParams });
    return apiRequest<TResponse>(url, "POST", data);
  }

  /** Full replace. */
  put<TResponse = IMessageResponse>(
    data: TUpdateData,
    queryParams?: Record<string, unknown>,
    path?: string,
  ) {
    const url = buildApiUrl(this.apiPath, { path, query: queryParams });
    return apiRequest<TResponse>(url, "PUT", data);
  }

  /** Partial update. */
  patch<TResponse = TEntity>(
    data: TUpdateData,
    queryParams?: Record<string, unknown>,
    path?: string,
  ) {
    const url = buildApiUrl(this.apiPath, { path, query: queryParams });
    return apiRequest<TResponse>(url, "PATCH", data);
  }

  /** Delete. */
  delete<TResponse = IMessageResponse>(
    queryParams?: Record<string, unknown>,
    path?: string,
  ) {
    const url = buildApiUrl(this.apiPath, { path, query: queryParams });
    return apiRequest<TResponse>(url, "DELETE");
  }
}
