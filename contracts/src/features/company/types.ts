import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface.js";
import type { TUserCredentials } from "../user/types.js";
import {
  companyFieldsSchema,
  companyFormSchema,
  companyListQuerySchema,
  createCompanySchema,
  updateCompanySchema,
} from "./schema.js";

/** The nested field bag on business / client / integration create. */
export type TCompanyFieldsData = z.input<typeof companyFieldsSchema>;
/**
 * The same bag *after* validation — what a server handler actually holds, since
 * the pipe has already parsed the body. Forms want the input type (a cleared
 * select is `""`); anything writing to the database wants this one.
 */
export type TCompanyFields = z.output<typeof companyFieldsSchema>;
export type TCreateCompanyData = z.input<typeof createCompanySchema>;
export type TUpdateCompanyData = z.input<typeof updateCompanySchema>;
export type TCompanyListQuery = z.infer<typeof companyListQuerySchema>;
export type TCompanyFormData = z.infer<typeof companyFormSchema>;

export type TCreateCompanyResponse = IMessageResponse & {
  credentials?: TUserCredentials;
  id: string;
};
