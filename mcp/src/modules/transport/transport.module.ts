import { Module } from "@nestjs/common";
import { PlatformModule } from "../platform/index.js";
import { HealthModule } from "../health/index.js";
import { McpController } from "./mcp.controller.js";
import { McpRegistryService } from "./mcp-registry.service.js";

@Module({
  imports: [PlatformModule, HealthModule],
  controllers: [McpController],
  providers: [McpRegistryService],
  exports: [McpRegistryService],
})
export class TransportModule {}
