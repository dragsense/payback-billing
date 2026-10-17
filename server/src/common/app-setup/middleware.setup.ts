import type { INestApplication } from "@nestjs/common";
import { RequestContextMiddleware } from "../context";
import { HttpLoggingMiddleware } from "../logging";
import {
  DomainTenantMiddleware,
  TenantMiddleware,
} from "../tenant";

/**
 * Register HTTP middleware early, in order:
 * 1. request context (ALS + X-Request-Id)
 * 2. domain extraction (`APP_MODE=domain_tenant`)
 * 3. tenantId extraction (`APP_MODE=single_domain_tenant`)
 * 4. access logging (uses that context)
 */
export function setupMiddleware(app: INestApplication): void {
  const requestContext = app.get(RequestContextMiddleware);
  const domainTenant = app.get(DomainTenantMiddleware);
  const tenant = app.get(TenantMiddleware);
  const httpLogging = app.get(HttpLoggingMiddleware);

  app.use(requestContext.use.bind(requestContext));
  app.use(domainTenant.use.bind(domainTenant));
  app.use(tenant.use.bind(tenant));
  app.use(httpLogging.use.bind(httpLogging));
}
