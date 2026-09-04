import { Controller, Get } from "@nestjs/common";
import { ApiOkResponse, ApiOperation, ApiTags } from "@nestjs/swagger";
import type { IHealth } from "@payback-billing/contracts";
import { Public } from "./common/auth";

@ApiTags("Health")
@Public()
@Controller("health")
export class HealthController {
  @Get()
  @ApiOperation({ summary: "Liveness check" })
  @ApiOkResponse({ description: "Service is up" })
  check(): IHealth {
    return { status: "ok", service: "server" };
  }
}
