import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface.js";
import type { clientSchema } from "./schema.js";
import type { TClientCredentials } from "./types.js";

export interface IClient extends z.infer<typeof clientSchema> {}

export interface ICreateClientResponse extends IMessageResponse {
  credentials: TClientCredentials;
}
