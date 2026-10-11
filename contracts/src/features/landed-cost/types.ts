import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface";
import type {
  cancelLandedCostSchema,
  createLandedCostSchema,
  landedCostChargeInputSchema,
  landedCostListQuerySchema,
  updateLandedCostSchema,
} from "./schema";

export type TCreateLandedCostData = z.infer<typeof createLandedCostSchema>;
export type TUpdateLandedCostData = z.infer<typeof updateLandedCostSchema>;
export type TLandedCostChargeInput = z.infer<typeof landedCostChargeInputSchema>;
export type TCancelLandedCostData = z.infer<typeof cancelLandedCostSchema>;
export type TLandedCostListQuery = z.infer<typeof landedCostListQuerySchema>;

export type TCreateLandedCostResponse = IMessageResponse & {
  id: string;
};
