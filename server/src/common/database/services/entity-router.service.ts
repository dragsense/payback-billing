import { Injectable } from "@nestjs/common";
import type {
  EntityManager,
  EntityTarget,
  ObjectLiteral,
  Repository,
} from "typeorm";
import { RequestContext } from "../../context";
import { DatabaseManager } from "./database-manager.service";

@Injectable()
export class EntityRouterService {
  constructor(private readonly databaseManager: DatabaseManager) {}

  getRepository<T extends ObjectLiteral>(
    entity: EntityTarget<T>,
    tenantId?: string,
  ): Repository<T> {
    if (RequestContext.get("isPlatformBusiness")) {
      return this.databaseManager.getRepository(entity, {});
    }
    const resolved =
      tenantId ?? RequestContext.get("tenantId") ?? undefined;
    return this.databaseManager.getRepository(entity, {
      tenantId: resolved,
    });
  }

  getManager(
    entity: EntityTarget<ObjectLiteral>,
    tenantId?: string,
  ): EntityManager {
    return this.getRepository(entity, tenantId).manager;
  }

  createTenantResources(tenantId: string): Promise<void> {
    return this.databaseManager.createTenantResources(tenantId);
  }

  tenantExists(tenantId: string): Promise<boolean> {
    return this.databaseManager.tenantExists(tenantId);
  }

  getMode() {
    return this.databaseManager.getMode();
  }
}
