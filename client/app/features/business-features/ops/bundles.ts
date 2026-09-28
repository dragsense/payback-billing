import { pickOps, type OpConfig } from "~/ops";
import { businessFeaturesOpsCore } from "./core";

/** Reading and editing a business's overrides, as one block. */
export const businessFeaturesSectionOps = (): Record<string, OpConfig> =>
  pickOps(businessFeaturesOpsCore, [
    "getBusinessFeatures",
    "updateBusinessFeatures",
  ]);
