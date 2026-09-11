import type { IBusiness } from "@payback-billing/contracts";

export type BusinessDetailRow = IBusiness & {
  user?: {
    email?: string;
    firstName?: string;
    lastName?: string;
  } | null;
};
