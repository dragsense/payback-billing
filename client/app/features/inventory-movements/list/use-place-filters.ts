import { useInventorySettings } from "~/features/inventory-settings";
import { useProductOptions } from "~/features/products";
import { useWarehouseOptions } from "~/features/warehouses";
import type { OpsStore } from "~/ops";

/**
 * The product and warehouse choices both stock lists filter by, as
 * `ListFilters` field config. The warehouse filter is left out while the
 * business has only one — there is nothing to choose between.
 */
export function usePlaceFilters(store: OpsStore) {
  const { multiWarehouse } = useInventorySettings();
  const { products } = useProductOptions(store);
  const { warehouses } = useWarehouseOptions(store);

  return {
    names: multiWarehouse
      ? (["productId", "warehouseId"] as const)
      : (["productId"] as const),
    productOptions: products.map((product) => ({
      value: product.id,
      label: product.sku ? `${product.name} (${product.sku})` : product.name,
    })),
    warehouseOptions: warehouses.map((warehouse) => ({
      value: warehouse.id,
      label: warehouse.name,
    })),
  };
}
