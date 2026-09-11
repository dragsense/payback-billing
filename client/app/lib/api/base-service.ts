import type {
  IMessageResponse,
  IPaginatedResponse,
} from "@payback-billing/contracts";
import { apiRequest, buildApiUrl } from "./http";

export type TListQueryParams = {
  page?: number;
  limit?: number;
} & Record<string, unknown>;

export type TPaginatedResponse<T> = IPaginatedResponse<T>;

export class BaseService<
  TEntity,
  TCreateData extends Record<string, unknown> = Record<string, unknown>,
  TUpdateData extends Record<string, unknown> = Record<string, unknown>,
> {
  protected apiPath: string;

  constructor(apiPath: string) {
    this.apiPath = apiPath.startsWith("/") ? apiPath : `/${apiPath}`;
  }

  get<TResponse = TEntity>(params: TListQueryParams = {}, path?: string) {
    const url = buildApiUrl(this.apiPath, { path, query: params });
    return apiRequest<TPaginatedResponse<TResponse>>(url, "GET");
  }

  getAll<TResponse = TEntity>(
    params?: Record<string, unknown>,
    path?: string,
  ) {
    const url = buildApiUrl(this.apiPath, { path, query: params });
    return apiRequest<TResponse[]>(url, "GET");
  }

  getSingle<TResponse = TEntity>(
    queryParams?: Record<string, unknown>,
    path?: string,
  ) {
    const url = buildApiUrl(this.apiPath, { path, query: queryParams });
    return apiRequest<TResponse>(url, "GET");
  }

  post<TResponse = TEntity>(
    data: TCreateData | TUpdateData,
    queryParams?: Record<string, unknown>,
    path?: string,
  ) {
    const url = buildApiUrl(this.apiPath, { path, query: queryParams });
    return apiRequest<TResponse>(url, "POST", data);
  }

  put<TResponse = IMessageResponse>(
    data: TUpdateData,
    queryParams?: Record<string, unknown>,
    path?: string,
  ) {
    const url = buildApiUrl(this.apiPath, { path, query: queryParams });
    return apiRequest<TResponse>(url, "PUT", data);
  }

  /**
   * `TBody` defaults to the entity's update shape, but sub-path endpoints
   * (`/:id/activate`, `/:id/adjust-stock`) PATCH their own contract — each
   * service method still types its own parameter, which is where the guarantee
   * belongs.
   */
  patch<TResponse = TEntity, TBody = TUpdateData>(
    data: TBody,
    queryParams?: Record<string, unknown>,
    path?: string,
  ) {
    const url = buildApiUrl(this.apiPath, { path, query: queryParams });
    return apiRequest<TResponse>(url, "PATCH", data);
  }

  delete<TResponse = IMessageResponse>(
    queryParams?: Record<string, unknown>,
    path?: string,
  ) {
    const url = buildApiUrl(this.apiPath, { path, query: queryParams });
    return apiRequest<TResponse>(url, "DELETE");
  }
}
