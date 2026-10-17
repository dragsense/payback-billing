import { AsyncLocalStorage } from "node:async_hooks";
import type { EUserLevels } from "@payback-billing/contracts";

export type RequestContextValues = {
  requestId: string;
  timezone: string | undefined;
  userId: string;
  userLevel: EUserLevels | number;
  tenantId: string | undefined;
  businessId: string | undefined;
  domain: string | undefined;
  /** Set for API-key requests: the key's business, used instead of the host's. */
  apiKeyBusinessId: string | undefined;
};

export class RequestContext {
  private static readonly storage = new AsyncLocalStorage<
    Map<keyof RequestContextValues, unknown>
  >();

  static run<T>(callback: () => T): T {
    return this.storage.run(new Map(), callback);
  }

  static get<K extends keyof RequestContextValues>(
    key: K,
  ): RequestContextValues[K] | undefined {
    return this.storage.getStore()?.get(key) as
      | RequestContextValues[K]
      | undefined;
  }

  static set<K extends keyof RequestContextValues>(
    key: K,
    value: RequestContextValues[K],
  ): void {
    this.storage.getStore()?.set(key, value);
  }
}
