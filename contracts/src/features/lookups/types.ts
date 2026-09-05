import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface.js";
import {
  createLookupValueSchema,
  createRateSchema,
  lookupListQuerySchema,
  lookupValueSchema,
} from "./schema.js";

export interface ILookupValue extends z.infer<typeof lookupValueSchema> {}

export type IHsCode = ILookupValue;
export type IRate = ILookupValue;
export type IItemNo = ILookupValue;
export type ISro = ILookupValue;
export type IUom = ILookupValue;

export type TCreateLookupValueData = z.input<typeof createLookupValueSchema>;
export type TCreateRateData = z.input<typeof createRateSchema>;
export type TLookupListQuery = z.infer<typeof lookupListQuerySchema>;

export type TCreateLookupValueResponse = IMessageResponse & {
  id: string;
  value: string;
};
