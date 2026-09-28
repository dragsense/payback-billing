import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface.js";
import type { TUserCredentials } from "../user/types.js";
import type { companySchema } from "./schema.js";

export interface ICompany extends z.infer<typeof companySchema> {}

export interface ICreateCompanyResponse extends IMessageResponse {
  /** Present only when the owner was created rather than picked. */
  credentials?: TUserCredentials;
  id: string;
}
