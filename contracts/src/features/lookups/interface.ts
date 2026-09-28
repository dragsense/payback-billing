import type { z } from "zod";
import type {
  lookupValueSchema,
  provinceSchema,
  saleTypeSchema,
} from "./schema.js";

export interface ILookupValue extends z.infer<typeof lookupValueSchema> {}

export type IHsCode = ILookupValue;
export type IRate = ILookupValue;
export type IItemNo = ILookupValue;
export type ISro = ILookupValue;
export type IUom = ILookupValue;
export type ICountry = ILookupValue;

export interface IProvince extends z.infer<typeof provinceSchema> {}

export interface ISaleType extends z.infer<typeof saleTypeSchema> {}
