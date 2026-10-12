import { useProductOptions } from "~/features/products";
import type { OpsStore } from "~/ops";

/** The product choices both stock lists filter by, as `ListFilters` field config. */
export function usePlaceFilters(store: OpsStore) {
  const { products } = useProductOptions(store);

  return {
    names: ["productId"] as const,
    productOptions: products.map((product) => ({
      value: product.id,
      label: product.sku ? `${product.name} (${product.sku})` : product.name,
    })),
  };
}
