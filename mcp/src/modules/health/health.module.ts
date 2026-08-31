import { Module } from "@nestjs/common";
import { HealthApiService } from "./api/health.service.js";
import { HealthTools } from "./tools/health.tools.js";

@Module({
  providers: [HealthApiService, HealthTools],
  exports: [HealthTools],
})
export class HealthModule {}
