import type { z } from "zod";
import type { customizationSchema, portalBootstrapSchema } from "./schema.js";

export interface ICustomization extends z.infer<typeof customizationSchema> {}
export interface IPortalBootstrap
  extends z.infer<typeof portalBootstrapSchema> {}
