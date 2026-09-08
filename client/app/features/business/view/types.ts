import type { IBusiness } from "@payback-billing/contracts";

export type { IBusinessBillingSummary } from "../api";

export type BusinessDetailRow = IBusiness & {
  user?: {
    email?: string;
    firstName?: string;
    lastName?: string;
  } | null;
};
