import type {
  IStaffDashboardStats,
  TBusinessDashboardQuery,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class StaffDashboardService extends BaseService<IStaffDashboardStats> {
  constructor() {
    super("/dashboards/staff");
  }

  getStats(query: TBusinessDashboardQuery = {}) {
    return this.getSingle<IStaffDashboardStats>(query);
  }
}

export const staffDashboardService = new StaffDashboardService();
