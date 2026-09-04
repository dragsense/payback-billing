import type { IHealth } from "@payback-billing/contracts";
import { BaseService } from "../../lib/api";

class HealthService extends BaseService<IHealth> {
  constructor() {
    super("/health");
  }

  check() {
    return this.getSingle<IHealth>();
  }
}

export const healthService = new HealthService();
