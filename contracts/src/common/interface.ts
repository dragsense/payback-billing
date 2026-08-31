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
