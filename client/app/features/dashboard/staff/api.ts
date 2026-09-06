import type { IStaffDashboardStats } from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class StaffDashboardService extends BaseService<IStaffDashboardStats> {
  constructor() {
    super("/dashboards/staff");
  }

  getStats() {
    return this.getSingle<IStaffDashboardStats>({});
  }
}

export const staffDashboardService = new StaffDashboardService();
