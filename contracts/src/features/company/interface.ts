import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface";
import type { TUserCredentials } from "../user/types";
import type { companySchema } from "./schema";

export interface ICompany extends z.infer<typeof companySchema> {}

export interface ICreateCompanyResponse extends IMessageResponse {
  /** Present only when the owner was created rather than picked. */
  credentials?: TUserCredentials;
  id: string;
}
