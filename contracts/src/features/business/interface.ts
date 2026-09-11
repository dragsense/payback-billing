import type { z } from "zod";
import type { businessSchema } from "./schema.js";
import type { IMessageResponse } from "../../common/interface.js";
import type { TUserCredentials } from "../user/types.js";

export interface IBusiness extends z.infer<typeof businessSchema> {}

export interface ICreateBusinessResponse extends IMessageResponse {
  credentials: TUserCredentials;
}