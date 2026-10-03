import type { z } from "zod";
import type {
  businessSchema,
  customDomainDnsSchema,
  impersonationLinkSchema,
} from "./schema.js";
import type { IMessageResponse } from "../../common/interface.js";
import type { TUserCredentials } from "../user/types.js";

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