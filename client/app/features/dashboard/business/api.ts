import type { IBusinessDashboardStats } from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class BusinessDashboardService extends BaseService<IBusinessDashboardStats> {
  constructor() {
    super("/dashboards/business");
  }

  getStats() {
    return this.getSingle<IBusinessDashboardStats>({});
  }
}

export const businessDashboardService = new BusinessDashboardService();
