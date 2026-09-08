import type { IOwnerDashboardStats } from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class OwnerDashboardService extends BaseService<IOwnerDashboardStats> {
  constructor() {
    super("/dashboards/owner");
  }

  getStats() {
    return this.getSingle<IOwnerDashboardStats>({});
  }
}

export const ownerDashboardService = new OwnerDashboardService();
