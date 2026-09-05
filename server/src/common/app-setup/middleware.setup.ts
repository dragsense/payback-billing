import type { INestApplication } from "@nestjs/common";
import { RequestContextMiddleware } from "../context";
import { HttpLoggingMiddleware } from "../logging";
import {
  SubdomainTenantMiddleware,
  TenantMiddleware,
} from "../tenant";

/**
 * Register HTTP middleware early, in order:
 * 1. request context (ALS + X-Request-Id)
 * 2. subdomain extraction (`APP_MODE=subdomain_tenant`)
 * 3. tenantId extraction (`APP_MODE=single_domain_tenant`)
 * 4. access logging (uses that context)
 */
export function setupMiddleware(app: INestApplication): void {
  const requestContext = app.get(RequestContextMiddleware);
  const subdomainTenant = app.get(SubdomainTenantMiddleware);
  const tenant = app.get(TenantMiddleware);
  const httpLogging = app.get(HttpLoggingMiddleware);

  app.use(requestContext.use.bind(requestContext));
  app.use(subdomainTenant.use.bind(subdomainTenant));
  app.use(tenant.use.bind(tenant));
  app.use(httpLogging.use.bind(httpLogging));
}
