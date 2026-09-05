import type {
  IPlatformOwnerDashboardStats,
  TPlatformOwnerDashboardQuery,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class PlatformOwnerDashboardService extends BaseService<IPlatformOwnerDashboardStats> {
  constructor() {
    super("/dashboards/platform-owner");
  }

  getStats(query: TPlatformOwnerDashboardQuery = {}) {
    return this.getSingle<IPlatformOwnerDashboardStats>(query);
  }
}

export const platformOwnerDashboardService =
  new PlatformOwnerDashboardService();
