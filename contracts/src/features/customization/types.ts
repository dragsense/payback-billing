import type { z } from "zod";
import {
  customizationSchema,
  portalBootstrapSchema,
  resetCustomizationSectionSchema,
  updateCustomizationSchema,
} from "./schema.js";

export interface ICustomization extends z.infer<typeof customizationSchema> {}
export interface IPortalBootstrap
  extends z.infer<typeof portalBootstrapSchema> {}

export type TUpdateCustomizationData = z.input<
  typeof updateCustomizationSchema
>;
export type TResetCustomizationSectionData = z.input<
  typeof resetCustomizationSectionSchema
>;
