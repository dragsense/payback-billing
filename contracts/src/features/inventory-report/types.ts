import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface";
import type {
  createReorderPurchaseOrdersSchema,
  inventoryReportFilterSchema,
  inventoryReportQuerySchema,
} from "./schema";

export type TInventoryReportQuery = z.infer<typeof inventoryReportQuerySchema>;
export type TInventoryReportFilter = z.infer<typeof inventoryReportFilterSchema>;
export type TCreateReorderPurchaseOrdersData = z.infer<
  typeof createReorderPurchaseOrdersSchema
>;

/** The draft orders raised — one per supplier. */
export type TCreateReorderPurchaseOrdersResponse = IMessageResponse & {
  purchaseOrderIds: string[];
  /** Suggested products left out because no supplier is linked to them. */
  skipped: number;
};
