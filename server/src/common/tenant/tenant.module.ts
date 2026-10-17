import { Global, Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { BaseBusinessModule } from "../base/business";
import { TenantGuard } from "./guards/tenant.guard";
import { TenantMiddleware } from "./middleware/tenant.middleware";
import { DomainTenantMiddleware } from "./middleware/domain-tenant.middleware";

@Global()
@Module({
  imports: [BaseBusinessModule],
  providers: [
    TenantMiddleware,
    DomainTenantMiddleware,
    TenantGuard,
    { provide: APP_GUARD, useClass: TenantGuard },
  ],
  exports: [
    BaseBusinessModule,
    TenantMiddleware,
    DomainTenantMiddleware,
    TenantGuard,
  ],
})
export class TenantModule {}
