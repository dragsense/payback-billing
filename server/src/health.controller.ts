import { Controller, Get } from '@nestjs/common';
import type { IHealth } from '@payback-billing/contracts';

@Controller('health')
export class HealthController {
  @Get()
  check(): IHealth {
    return { status: 'ok', service: 'server' };
  }
}
