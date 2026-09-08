import type { IStaff } from "@payback-billing/contracts";

export type StaffDetailRow = IStaff & {
  user?: {
    email?: string;
    firstName?: string;
    lastName?: string;
  } | null;
};
