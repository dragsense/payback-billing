import type { IClientDashboardStats } from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class ClientDashboardService extends BaseService<IClientDashboardStats> {
  constructor() {
    super("/dashboards/client");
  }

  getStats() {
    return this.getSingle<IClientDashboardStats>({});
  }
}

export const clientDashboardService = new ClientDashboardService();
