import type { IClient } from "@payback-billing/contracts";

export type ClientDetailRow = IClient & {
  user?: {
    email?: string;
    firstName?: string;
    lastName?: string;
  } | null;
};
