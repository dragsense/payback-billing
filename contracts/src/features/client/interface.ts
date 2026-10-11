import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface";
import type { clientSchema } from "./schema";
import type { TClientCredentials } from "./types";

export interface IClient extends z.infer<typeof clientSchema> {}

export interface ICreateClientResponse extends IMessageResponse {
  /**
   * Present only when the owner was created rather than picked from the
   * dropdown — an existing user keeps the password they already log in with.
   */
  credentials?: TClientCredentials;
}
