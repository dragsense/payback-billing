import { RequestContext } from "../context";
import type { EventPayload } from "./types";

export type EventContextData = {
  tenantId?: string;
  businessId?: string;
  userId?: string;
  subdomain?: string;
};

export async function runWithEventContext<T>(
  payload: EventPayload,
  fn: () => T | Promise<T>,
): Promise<T> {
  const data = (payload.data ?? {}) as EventContextData &
    Record<string, unknown>;

  return RequestContext.run(async () => {
    if (typeof data.tenantId === "string" && data.tenantId) {
      RequestContext.set("tenantId", data.tenantId);
    }
    if (typeof data.businessId === "string" && data.businessId) {
      RequestContext.set("businessId", data.businessId);
    }
    if (typeof data.userId === "string" && data.userId) {
      RequestContext.set("userId", data.userId);
    }
    if (typeof data.subdomain === "string" && data.subdomain) {
      RequestContext.set("subdomain", data.subdomain);
    }
    return fn();
  });
}

export function eventContextFromPayload(
  payload: EventPayload,
): EventContextData {
  const data = (payload.data ?? {}) as EventContextData;
  return {
    tenantId: typeof data.tenantId === "string" ? data.tenantId : undefined,
    businessId:
      typeof data.businessId === "string" ? data.businessId : undefined,
    userId: typeof data.userId === "string" ? data.userId : undefined,
    subdomain: typeof data.subdomain === "string" ? data.subdomain : undefined,
  };
}
