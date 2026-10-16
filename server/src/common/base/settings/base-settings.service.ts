import { Injectable } from "@nestjs/common";
import {
  ESettingType,
  EUserLevels,
  type TSettingWriteData,
} from "@payback-billing/contracts";
import type { EntityManager } from "typeorm";
import { QueryFailedError } from "typeorm";
import {
  EntityService,
  type IBoundEntityService,
} from "../../database";
import { RequestContext } from "../../context";
import type { AccessScope, EntityQueryConfig } from "../../query";
import { SettingEntity } from "./entities";

export const SETTING_QUERY: EntityQueryConfig = {
  alias: "setting",
  // A setting is identified by (entityId, key) across the whole table — that
  // is its unique index. Scoping lookups by the request's tenant hides rows
  // written under another context (e.g. defaults seeded by whoever created
  // the user) and turns the next save into a duplicate insert.
  skipTenantScope: true,
  sortable: ["createdAt", "key"],
  defaultSort: { field: "key", order: "ASC" },
  searchable: ["key", "description"],
};

/** Internal callers that read or write another user's settings on purpose. */
export type TSettingsAccessOptions = { unscoped?: boolean };

/**
 * Whose settings the caller may reach, besides the entity being asked for:
 * the platform owner any; admin and staff their tenant's and their own; a
 * super admin or client only their own.
 */
function settingsAccessScopes(): AccessScope[] {
  const level = RequestContext.get("userLevel");
  const userId = RequestContext.get("userId");
  if (level === undefined || level === EUserLevels.PLATFORM_OWNER) return [];
  const own: AccessScope = {
    type: "eq",
    column: "entityId",
    value: String(userId),
    param: "__settingsOwnId",
  };
  const tenantId = RequestContext.get("tenantId");
  if ((level === EUserLevels.ADMIN || level === EUserLevels.STAFF) && tenantId) {
    return [
      {
        type: "or",
        scopes: [
          own,
          {
            type: "eq",
            column: "tenantId",
            value: String(tenantId),
            param: "__settingsTenantId",
          },
        ],
      },
    ];
  }
  return [own];
}

@Injectable()
export class BaseSettingsService {
  private readonly entity: IBoundEntityService<SettingEntity>;

  constructor(private readonly entityService: EntityService) {
    this.entity = this.entityService.bind(SettingEntity, SETTING_QUERY);
  }

  /** The entity's own rows, narrowed to what the caller may reach. */
  private access(
    entityId: string,
    options?: TSettingsAccessOptions,
  ): AccessScope[] {
    const entity: AccessScope = {
      type: "eq",
      column: "entityId",
      value: entityId,
    };
    return options?.unscoped ? [entity] : [entity, ...settingsAccessScopes()];
  }

  async getEntitySettings(
    entityId: string,
    options?: TSettingsAccessOptions,
  ): Promise<Record<string, unknown>> {
    const page = await this.entity.list(
      { page: 1, limit: 1 },
      { access: this.access(entityId, options), skipPagination: true },
    );
    const result: Record<string, unknown> = {};
    for (const row of page.data) {
      result[row.key] = this.parseValue(row.value, row.type);
    }
    return result;
  }

  async getSettings(
    entityId: string,
    prefix?: string,
    options?: TSettingsAccessOptions,
  ): Promise<Record<string, unknown>> {
    const flat = await this.getEntitySettings(entityId, options);
    const result: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(flat)) {
      if (prefix && !key.startsWith(`${prefix}.`)) continue;
      const cleanKey = prefix ? key.slice(prefix.length + 1) : key;
      this.setNestedValue(result, cleanKey, value);
    }

    return result;
  }

  async getSetting(entityId: string, key: string): Promise<unknown> {
    const row = await this.entity.get(
      { entityId, key },
      { access: this.access(entityId) },
    );
    if (!row) return null;
    return this.parseValue(row.value, row.type);
  }

  async setSetting(
    entityId: string,
    key: string,
    value: unknown,
    type: ESettingType = ESettingType.STRING,
    description?: string,
    manager?: EntityManager,
    tenantId?: string | null,
  ): Promise<SettingEntity> {
    try {
      return await this.writeSetting(
        entityId,
        key,
        value,
        type,
        description,
        manager,
        tenantId,
      );
    } catch (error) {
      // Concurrent writers can both miss the existing row and race to
      // insert; retry once as an update once the other insert has landed.
      if (!this.isDuplicateSettingError(error)) throw error;
      return this.writeSetting(
        entityId,
        key,
        value,
        type,
        description,
        manager,
        tenantId,
      );
    }
  }

  private async writeSetting(
    entityId: string,
    key: string,
    value: unknown,
    type: ESettingType,
    description: string | undefined,
    manager: EntityManager | undefined,
    tenantId: string | null | undefined,
  ): Promise<SettingEntity> {
    const stringValue = this.stringifyValue(value, type);
    const existing = await this.entity.get(
      { entityId, key },
      { access: this.access(entityId) },
      manager,
    );

    // Rows stamped with the wrong tenant are corrected as they are rewritten.
    const fixTenant = tenantId !== undefined && existing?.tenantId !== tenantId;

    if (existing) {
      if (manager) {
        existing.value = stringValue;
        existing.type = type;
        if (description !== undefined) existing.description = description;
        if (fixTenant) existing.tenantId = tenantId;
        return manager.save(existing);
      }
      // Scoped by owner entity, like the read above. Left to the default, the
      // update would look the row up by *who created it* — and a user's
      // default settings are created by whoever created the user, so the
      // user's own save would not find them ("Entity not found").
      return this.entity.update(
        existing.id,
        {
          value: stringValue,
          type,
          ...(description !== undefined ? { description } : {}),
          ...(fixTenant ? { tenantId } : {}),
        },
        undefined,
        { access: this.access(entityId) },
      );
    }

    const row = {
      entityId,
      key,
      value: stringValue,
      type,
      description: description ?? undefined,
      isPublic: false,
      isEditable: true,
      // Left unset, the row takes the request's tenant.
      ...(tenantId !== undefined ? { tenantId } : {}),
    };

    return this.entity.create(row, undefined, manager);
  }

  private isDuplicateSettingError(error: unknown): boolean {
    return (
      error instanceof QueryFailedError &&
      (error.driverError as { code?: string } | undefined)?.code === "23505"
    );
  }

  /**
   * `tenantId` is the tenant the settings' owner belongs to. Pass it for
   * user-owned settings: the request's tenant is the *caller's*, which is not
   * the owner's when one user writes another's settings.
   */
  async saveSettings(
    entityId: string,
    data: Record<string, unknown>,
    prefix = "",
    manager?: EntityManager,
    tenantId?: string | null,
  ): Promise<SettingEntity[]> {
    const batch: Record<string, TSettingWriteData> = {};
    this.processObject(data, batch, prefix);
    const results: SettingEntity[] = [];

    for (const [key, config] of Object.entries(batch)) {
      if (config.clear) {
        await this.deleteSetting(entityId, key, manager);
        continue;
      }
      results.push(
        await this.setSetting(
          entityId,
          key,
          config.value,
          config.type ?? ESettingType.STRING,
          config.description,
          manager,
          tenantId,
        ),
      );
    }

    return results;
  }

  async deleteSetting(
    entityId: string,
    key: string,
    manager?: EntityManager,
  ): Promise<boolean> {
    const row = await this.entity.get(
      { entityId, key },
      { access: this.access(entityId) },
      manager,
    );
    if (!row) return false;
    if (manager) {
      await manager.delete(SettingEntity, row.id);
    } else {
      await this.entity.hardDelete(row.id, undefined, {
        access: this.access(entityId),
      });
    }
    return true;
  }

  private processObject(
    obj: Record<string, unknown>,
    batch: Record<string, TSettingWriteData>,
    prefix: string,
    parentKey = "",
  ): void {
    for (const [key, value] of Object.entries(obj)) {
      if (value === undefined) continue;

      const fullKey = parentKey ? `${parentKey}.${key}` : key;
      const settingKey = prefix ? `${prefix}.${fullKey}` : fullKey;

      // null clears the stored key (e.g. timezone → device default).
      if (value === null) {
        batch[settingKey] = { value: null, clear: true };
        continue;
      }

      if (
        typeof value === "object" &&
        !Array.isArray(value) &&
        !(value instanceof Date)
      ) {
        this.processObject(
          value as Record<string, unknown>,
          batch,
          prefix,
          fullKey,
        );
        continue;
      }

      batch[settingKey] = {
        value,
        type: this.detectValueType(value),
        description: `Setting: ${fullKey}`,
      };
    }
  }

  private detectValueType(value: unknown): ESettingType {
    if (typeof value === "boolean") return ESettingType.BOOLEAN;
    if (typeof value === "number") return ESettingType.NUMBER;
    if (Array.isArray(value)) return ESettingType.ARRAY;
    if (typeof value === "object" && value !== null) return ESettingType.JSON;
    return ESettingType.STRING;
  }

  private setNestedValue(
    obj: Record<string, unknown>,
    path: string,
    value: unknown,
  ): void {
    const keys = path.split(".");
    let current = obj;

    for (let i = 0; i < keys.length - 1; i++) {
      const key = keys[i]!;
      if (!(key in current) || typeof current[key] !== "object") {
        current[key] = {};
      }
      current = current[key] as Record<string, unknown>;
    }

    current[keys[keys.length - 1]!] = value;
  }

  private parseValue(value: string, type: ESettingType): unknown {
    switch (type) {
      case ESettingType.NUMBER:
        return Number.parseFloat(value);
      case ESettingType.BOOLEAN:
        return value === "true";
      case ESettingType.JSON:
      case ESettingType.ARRAY:
        return JSON.parse(value) as unknown;
      default:
        return value;
    }
  }

  private stringifyValue(value: unknown, type: ESettingType): string {
    switch (type) {
      case ESettingType.JSON:
      case ESettingType.ARRAY:
        return JSON.stringify(value);
      default:
        return String(value);
    }
  }
}
