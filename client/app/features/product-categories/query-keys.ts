export const productCategoryKeys = {
  all: ["product-categories"] as const,
  lists: () => [...productCategoryKeys.all, "list"] as const,
  list: (params: Record<string, unknown>) =>
    [...productCategoryKeys.lists(), params] as const,
  picker: (params: Record<string, unknown>) =>
    [...productCategoryKeys.lists(), "picker", params] as const,
};
