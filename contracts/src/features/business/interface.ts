import type { z } from "zod";
import type {
  businessAdminSchema,
  businessSchema,
  customDomainDnsSchema,
  impersonationLinkSchema,
} from "./schema";
import type { IMessageResponse } from "../../common/interface";
import type { TUserCredentials } from "../user/types";

export interface IBusiness extends z.infer<typeof businessSchema> {}

export interface ICustomDomainDns
  extends z.infer<typeof customDomainDnsSchema> {}

export interface IImpersonationLink
  extends z.infer<typeof impersonationLinkSchema> {}

export interface ICreateBusinessResponse extends IMessageResponse {
  /**
   * Present only when the owner was created rather than picked from the
   * dropdown — an existing user keeps the password they already log in with.
   */
  credentials?: TUserCredentials;
}

export interface IBusinessAdmin extends z.infer<typeof businessAdminSchema> {}
