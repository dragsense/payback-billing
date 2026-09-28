import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface.js";
import {
  createLookupFormSchema,
  createProvinceSchema,
  createLookupValueSchema,
  createRateSchema,
  createSaleTypeSchema,
  lookupListQuerySchema,
  updateLookupValueSchema,
  updateProvinceSchema,
  updateRateSchema,
  updateSaleTypeSchema,
} from "./schema.js";

export type TCreateLookupValueData = z.input<typeof createLookupValueSchema>;
export type TCreateRateData = z.input<typeof createRateSchema>;
export type TCreateSaleTypeData = z.input<typeof createSaleTypeSchema>;
export type TCreateProvinceData = z.input<typeof createProvinceSchema>;
export type TCreateLookupFormData = z.infer<typeof createLookupFormSchema>;
export type TUpdateLookupValueData = z.input<typeof updateLookupValueSchema>;
export type TUpdateRateData = z.input<typeof updateRateSchema>;
export type TUpdateSaleTypeData = z.input<typeof updateSaleTypeSchema>;
export type TUpdateProvinceData = z.input<typeof updateProvinceSchema>;
export type TLookupListQuery = z.infer<typeof lookupListQuerySchema>;

export type TCreateLookupValueResponse = IMessageResponse & {
  id: string;
  value: string;
};
