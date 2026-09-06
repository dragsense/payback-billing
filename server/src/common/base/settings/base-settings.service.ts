import { Injectable } from "@nestjs/common";
import {
  ESettingType,
  type TSettingWriteData,
} from "@payback-billing/contracts";
import type { EntityManager } from "typeorm";
import { QueryFailedError } from "typeorm";
import {
  EntityService,
  type IBoundEntityService,
} from "../../database";
import type { EntityQueryConfig } from "../../query";
import { SettingEntity } from "./entities";

export const SETTING_QUERY: EntityQueryConfig = {
  alias: "setting",
  sortable: ["createdAt", "key"],
  defaultSort: { field: "key", order: "ASC" },
  searchable: ["key", "description"],
};

@Injectable()
export class BaseSettingsService {
  private readonly entity: IBoundEntityService<SettingEntity>;

  constructor(private readonly entityService: EntityService) {
    this.entity = this.entityService.bind(SettingEntity, SETTING_QUERY);
  }

  async getEntitySettings(entityId: string): Promise<Record<string, unknown>> {
    const page = await this.entity.list(
      { page: 1, limit: 1 },
      {
        access: { type: "eq", column: "entityId", value: entityId },
        skipPagination: true,
      },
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
  ): Promise<Record<string, unknown>> {
    const flat = await this.getEntitySettings(entityId);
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
      { access: { type: "eq", column: "entityId", value: entityId } },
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
  ): Promise<SettingEntity> {
    try {
      return await this.writeSetting(
        entityId,
        key,
        value,
        type,
        description,
        manager,
      );
    } catch (error) {
      // Concurrent writers can both miss the existing row and race to
      // insert; retry once as an update once the other insert has landed.
      if (!this.isDuplicateSettingError(error)) throw error;
      return this.writeSetting(entityId, key, value, type, description, manager);
    }
  }

  private async writeSetting(
    entityId: string,
    key: string,
    value: unknown,
    type: ESettingType,
    description: string | undefined,
    manager: EntityManager | undefined,
  ): Promise<SettingEntity> {
    const stringValue = this.stringifyValue(value, type);
    const existing = manager
      ? await manager.getRepository(SettingEntity).findOne({
          where: { entityId, key },
        })
      : await this.entity.get(
          { entityId, key },
          { access: { type: "eq", column: "entityId", value: entityId } },
        );

    if (existing) {
      if (manager) {
        existing.value = stringValue;
        existing.type = type;
        if (description !== undefined) existing.description = description;
        return manager.getRepository(SettingEntity).save(existing);
      }
      return this.entity.update(existing.id, {
        value: stringValue,
        type,
        ...(description !== undefined ? { description } : {}),
      });
    }

    const row = {
      entityId,
      key,
      value: stringValue,
      type,
      description: description ?? undefined,
      isPublic: false,
      isEditable: true,
    };

    if (manager) {
      return manager
        .getRepository(SettingEntity)
        .save(manager.getRepository(SettingEntity).create(row));
    }

    return this.entity.create(row);
  }

  private isDuplicateSettingError(error: unknown): boolean {
    return (
      error instanceof QueryFailedError &&
      (error.driverError as { code?: string } | undefined)?.code === "23505"
    );
  }

  async saveSettings(
    entityId: string,
    data: Record<string, unknown>,
    prefix = "",
    manager?: EntityManager,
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
    const row = manager
      ? await manager.getRepository(SettingEntity).findOne({
          where: { entityId, key },
        })
      : await this.entity.get(
          { entityId, key },
          { access: { type: "eq", column: "entityId", value: entityId } },
        );
    if (!row) return false;
    if (manager) {
      await manager.getRepository(SettingEntity).delete(row.id);
    } else {
      await this.entity.hardDelete(row.id);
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
