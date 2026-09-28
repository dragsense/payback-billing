import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface.js";
import type { clientSchema } from "./schema.js";
import type { TClientCredentials } from "./types.js";

export interface IClient extends z.infer<typeof clientSchema> {}

export interface ICreateClientResponse extends IMessageResponse {
  /**
   * Present only when the owner was created rather than picked from the
   * dropdown — an existing user keeps the password they already log in with.
   */
  credentials?: TClientCredentials;
}
