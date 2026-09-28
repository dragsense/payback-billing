import { z } from "zod";
import { field } from "../../lib/field-meta.js";
import { ESubscriptionFeatures } from "../subscription/enum.js";

const featureListSchema = z.array(z.nativeEnum(ESubscriptionFeatures));

/** `GET /business-features/:businessId` */
export const businessFeaturesSchema = z.object({
  businessId: z.string().uuid(),
  includeFeatures: featureListSchema,
  excludeFeatures: featureListSchema,
});

/**
 * `PATCH /business-features/:businessId` — the overrides only.
 *
 * Their own endpoint, like the business's company and its owner: a business
 * record and its feature deltas are edited separately, so saving one cannot
 * silently rewrite the other.
 */
export const updateBusinessFeaturesSchema = z.object({
  includeFeatures: field(featureListSchema.optional().default([]), {
    type: "multiSelect",
    label: "Include features",
    order: 1,
  }),
  excludeFeatures: field(featureListSchema.optional().default([]), {
    type: "multiSelect",
    label: "Exclude features",
    order: 2,
  }),
});
