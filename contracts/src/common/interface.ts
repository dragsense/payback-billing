/** Simple `{ message }` result (delete, etc.). */
export interface IMessageResponse {
  message: string;
}

/** Pagination fields on a list response. */
export interface IPaginationMeta {
  total: number;
  page: number;
  limit: number;
  lastPage: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

/**
 * Flat paginated list (`IPaginatedResponse`).
 * `{ data, total, page, limit, lastPage, hasNextPage, hasPrevPage }`
 */
export interface IPaginatedResponse<T> extends IPaginationMeta {
  data: T[];
}

/**
 * Page-level figures for a list (`GET /<resource>/stats`): `total` plus the
 * resource's own named figures, over the rows the list's filters match.
 */
export type IListStats<K extends string = string> = Record<K | "total", number>;
