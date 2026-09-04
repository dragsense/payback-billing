/** List-query filter kind for server `FilterSpec` / Zod field meta. */
export type TQueryFilterKind = "eq" | "in" | "eqi" | "between" | "bool";

export type TListFilterSpec = {
  type: TQueryFilterKind;
  /**
   * DB column or nested path; defaults to the query param / schema key.
   * Nested OK: `sender.firstName`.
   */
  column: string;
};
