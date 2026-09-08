import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface.js";
import {
  createLookupFormSchema,
  createLookupValueSchema,
  createRateSchema,
  createSaleTypeSchema,
  lookupListQuerySchema,
} from "./schema.js";

export type TCreateLookupValueData = z.input<typeof createLookupValueSchema>;
export type TCreateRateData = z.input<typeof createRateSchema>;
export type TCreateSaleTypeData = z.input<typeof createSaleTypeSchema>;
export type TCreateLookupFormData = z.infer<typeof createLookupFormSchema>;
export type TLookupListQuery = z.infer<typeof lookupListQuerySchema>;

export type TCreateLookupValueResponse = IMessageResponse & {
  id: string;
  value: string;
};
