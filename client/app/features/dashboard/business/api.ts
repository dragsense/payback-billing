import type {
  IBusinessDashboardStats,
  TBusinessDashboardQuery,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class BusinessDashboardService extends BaseService<IBusinessDashboardStats> {
  constructor() {
    super("/dashboards/business");
  }

  getStats(query: TBusinessDashboardQuery = {}) {
    return this.getSingle<IBusinessDashboardStats>(query);
  }
}

export const businessDashboardService = new BusinessDashboardService();
