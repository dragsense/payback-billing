import type { z } from "zod";
import type {
  landedCostAllocationSchema,
  landedCostChargeSchema,
  landedCostSchema,
  landedCostTargetSchema,
} from "./schema";

export interface ILandedCost extends z.infer<typeof landedCostSchema> {}
export interface ILandedCostCharge
  extends z.infer<typeof landedCostChargeSchema> {}
export interface ILandedCostAllocation
  extends z.infer<typeof landedCostAllocationSchema> {}
export interface ILandedCostTarget
  extends z.infer<typeof landedCostTargetSchema> {}
