export const productSerialKeys = {
  all: ["product-serials"] as const,
  list: (params: Record<string, unknown> = {}) =>
    [...productSerialKeys.all, "list", params] as const,
  lists: () => [...productSerialKeys.all, "list"] as const,
  /** The units of one product that can be sold right now. */
  sellable: (productId: string) =>
    [...productSerialKeys.all, "sellable", productId] as const,
};
