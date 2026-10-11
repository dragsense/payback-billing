export const stockTransferKeys = {
  all: ["stock-transfers"] as const,
  list: (params: Record<string, unknown> = {}) =>
    [...stockTransferKeys.all, "list", params] as const,
  lists: () => [...stockTransferKeys.all, "list"] as const,
  detail: (id: string) => [...stockTransferKeys.all, "detail", id] as const,
};
