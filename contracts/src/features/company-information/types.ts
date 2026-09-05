import type { z } from "zod";
import {
  companyInformationSchema,
  createCompanyInformationSchema,
  updateCompanyInformationSchema,
} from "./schema.js";

export interface ICompanyInformation
  extends z.infer<typeof companyInformationSchema> {}

export type TCreateCompanyInformationData = z.input<
  typeof createCompanyInformationSchema
>;
export type TUpdateCompanyInformationData = z.input<
  typeof updateCompanyInformationSchema
>;
