import type { z } from "zod";
import {
  companyInformationFormSchema,
  companyInformationProfileSchema,
  companyInformationProfilesSchema,
  createCompanyInformationSchema,
  updateCompanyInformationSchema,
} from "./schema.js";

export type TCreateCompanyInformationData = z.input<
  typeof createCompanyInformationSchema
>;
export type TUpdateCompanyInformationData = z.input<
  typeof updateCompanyInformationSchema
>;
export type TCompanyInformationProfileData = z.input<
  typeof companyInformationProfileSchema
>;
export type TCompanyInformationProfilesData = z.input<
  typeof companyInformationProfilesSchema
>;
export type TCompanyInformationFormData = z.infer<
  typeof companyInformationFormSchema
>;
