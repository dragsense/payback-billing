import type { IClient } from "@payback-billing/contracts";

export type { IClientBillingSummary } from "../api";

export type ClientDetailRow = IClient & {
  user?: {
    email?: string;
    firstName?: string;
    lastName?: string;
  } | null;
};
