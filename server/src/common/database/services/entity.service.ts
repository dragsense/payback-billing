import { Injectable, NotFoundException } from "@nestjs/common";
import {
  buildPaginatedResponse,
  type IListStats,
} from "@payback-billing/contracts";
import type {
  DeepPartial,
  EntityManager,
  EntityTarget,
  ObjectLiteral,
  Repository,
  SelectQueryBuilder,
} from "typeorm";
import { RequestContext } from "../../context";
import {
  buildEntityQuery,
  findOneEntity,
  paginateQuery,
  type EntityKey,
  type EntityQueryConfig,
  type ListQueryInput,
  type PaginatedRows,
} from "../../query";
import type {
  IBoundEntityService,
  ICreateEntityCallbacks,
  IDeleteEntityCallbacks,
  IEntityMutationOptions,
  IEntityService,
  IUpdateEntityCallbacks,
} from "../interfaces";
import { EntityRouterService } from "./entity-router.service";

/**
 * Shared entity mutations (CrudService-style callbacks + template routing).
 *
 * Bind once with `bind` in a feature service (returns a dedicated helper;
 * does not mutate this singleton).
 *
 * @example
 * private readonly entity = this.entityService.bind(TaskEntity, TASK_QUERY);
 * const page = await this.entity.list(query, { beforeQuery });
 * await this.entity.get(id);
 * await this.entity.create(data, { beforeCreate, afterCreate });
 */
@Injectable()
export class EntityService implements IEntityService {
  constructor(private readonly entityRouter: EntityRouterService) {}

  bind<T extends ObjectLiteral>(
    entity: EntityTarget<T>,
    config: EntityQueryConfig,
  ): IBoundEntityService<T> {
    return {
      getRepository: (tenantId) => this.getRepository(entity, tenantId),
      getManager: (tenantId) => this.getManager(entity, tenantId),
      list: (query, options) => this.list(entity, config, query, options),
      query: (query, options) => this.query(entity, config, query, options),
      stats: (query, figures, options) =>
        this.stats(entity, config, query, figures, options),
      /** `get` — returns `null` when missing. */
      get: (key, options, manager) =>
        this.get(entity, config, key, options, manager),
      require: (key, options, manager) =>
        this.require(entity, config, key, options, manager),
      create: (data, callbacks, manager) =>
        this.create(entity, data, callbacks, manager),
      update: (key, data, callbacks, options) =>
        this.update(entity, config, key, data, callbacks, options),
      softDelete: (key, callbacks, options) =>
        this.softDelete(entity, config, key, callbacks, options),
      restore: (key, options) => this.restore(entity, config, key, options),
      hardDelete: (key, callbacks, options) =>
        this.hardDelete(entity, config, key, callbacks, options),
      softDeleteMany: (keys, options) =>
        this.softDeleteMany(entity, config, keys, options),
    };
  }

  getRepository<T extends ObjectLiteral>(
    entity: EntityTarget<T>,
    tenantId?: string,
  ): Repository<T> {
    return this.entityRouter.getRepository(entity, tenantId);
  }

  getManager(
    entity: EntityTarget<ObjectLiteral>,
    tenantId?: string,
  ): EntityManager {
    return this.entityRouter.getManager(entity, tenantId);
  }

  async list<T extends ObjectLiteral>(
    entity: EntityTarget<T>,
    config: EntityQueryConfig,
    query: ListQueryInput,
    options?: IEntityMutationOptions,
  ): Promise<PaginatedRows<T>> {
    const qb = await this.query(entity, config, query, options);
    const skipPagination =
      options?.skipPagination === true || config.skipPagination === true;
    if (skipPagination) {
      const data = await qb.getMany();
      return buildPaginatedResponse(data, data.length, 1, data.length || 1);
    }
    return paginateQuery(qb, query.page, query.limit);
  }

  /**
   * The scoped query builder `list` runs — tenant, access, soft delete and
   * the query's own filters applied — for callers that need something a page
   * of rows cannot give them: a count, a sum, a GROUP BY.
   */
  query<T extends ObjectLiteral>(
    entity: EntityTarget<T>,
    config: EntityQueryConfig,
    query: ListQueryInput = { page: 1, limit: 1 },
    options?: IEntityMutationOptions,
  ): Promise<SelectQueryBuilder<T>> {
    // `?deleted=true` (see `querySchema`) lists only soft-deleted rows — the
    // "trash" view every restorable list uses.
    const { deleted, ...rest } = query as ListQueryInput & { deleted?: boolean };
    const { queryConfig, queryOptions } = this.mergeQueryOptions(config, {
      ...options,
      deletedOnly: options?.deletedOnly ?? deleted === true,
    });
    return buildEntityQuery(
      this.getRepository(entity),
      queryConfig,
      {
        ...rest,
        _relations: query._relations ?? options?._relations,
        _select: query._select ?? options?._select,
      },
      queryOptions,
    );
  }

  /**
   * Page-level figures for a list, in one query: `total` plus each of
   * `figures` (name → SQL aggregate). Built on `query`, so the tenant,
   * access, soft-delete scope and the caller's filters match `list` exactly;
   * paging, sorting and the client's `_relations` / `_select` are dropped.
   * A figure that reads a joined column needs that join in
   * `options._relations`.
   */
  async stats<T extends ObjectLiteral, K extends string>(
    entity: EntityTarget<T>,
    config: EntityQueryConfig,
    query: ListQueryInput,
    figures: Record<K, string>,
    options?: IEntityMutationOptions,
  ): Promise<IListStats<K>> {
    const {
      _relations: _r,
      _select: _s,
      sortBy: _sb,
      sortOrder: _so,
      sortFields: _sf,
      ...filters
    } = query;
    const qb = await this.query(
      entity,
      config,
      { ...filters, page: 1, limit: 1 },
      { ...options, _select: undefined },
    );

    qb.select("COUNT(*)", "total");
    for (const [name, expression] of Object.entries<string>(figures)) {
      qb.addSelect(expression, name);
    }
    // An aggregate without GROUP BY cannot be ordered by a row column.
    qb.orderBy();

    const raw = (await qb.getRawOne<Record<string, string | null>>()) ?? {};
    const stats: Record<string, number> = { total: Number(raw.total) || 0 };
    for (const name of Object.keys(figures)) {
      stats[name] = Number(raw[name]) || 0;
    }
    return stats as IListStats<K>;
  }

  async get<T extends ObjectLiteral>(
    entity: EntityTarget<T>,
    config: EntityQueryConfig,
    key: EntityKey,
    options?: IEntityMutationOptions,
    manager?: EntityManager,
  ): Promise<T | null> {
    const repo = manager?.getRepository(entity) ?? this.getRepository(entity);
    const { queryConfig, queryOptions } = this.mergeQueryOptions(
      config,
      options,
    );
    return findOneEntity(
      repo,
      queryConfig,
      key,
      {
        _relations: options?._relations,
        _select: options?._select,
      },
      queryOptions,
    );
  }

  async require<T extends ObjectLiteral>(
    entity: EntityTarget<T>,
    config: EntityQueryConfig,
    key: EntityKey,
    options?: IEntityMutationOptions,
    manager?: EntityManager,
  ): Promise<T> {
    const row = await this.get(entity, config, key, options, manager);
    if (!row) throw new NotFoundException("Entity not found");
    return row;
  }

  create<
    T extends ObjectLiteral,
    TData extends DeepPartial<T> = DeepPartial<T>,
  >(
    entity: EntityTarget<T>,
    data: TData,
    callbacks?: ICreateEntityCallbacks<T, TData>,
    manager?: EntityManager,
  ): Promise<T> {
    const run = async (mgr: EntityManager) => {
      const repo = mgr.getRepository(entity);
      let processed = { ...data } as TData;

      if (callbacks?.beforeCreate) {
        processed = await callbacks.beforeCreate(processed, mgr);
      }
      // After beforeCreate, so callbacks can still set audit fields explicitly.
      processed = this.stampCreate(repo, processed);

      const saved = await mgr.save(repo.create(processed));

      if (callbacks?.afterCreate) {
        await callbacks.afterCreate(saved, mgr);
      }

      return saved;
    };

    if (manager) return run(manager);
    return this.getManager(entity).transaction(run);
  }

  update<T extends ObjectLiteral, TData extends Partial<T> = Partial<T>>(
    entity: EntityTarget<T>,
    config: EntityQueryConfig,
    key: EntityKey,
    data: TData,
    callbacks?: IUpdateEntityCallbacks<T, TData>,
    options?: IEntityMutationOptions,
  ): Promise<T> {
    return this.getManager(entity).transaction(async (manager) => {
      const existingEntity = await this.require(
        entity,
        config,
        key,
        options,
        manager,
      );

      let processedData = { ...data };
      if (callbacks?.beforeUpdate) {
        processedData = await callbacks.beforeUpdate(
          processedData,
          existingEntity,
          manager,
        );
      }
      processedData = this.stampUpdate(
        manager.getRepository(entity),
        processedData,
      );

      Object.assign(existingEntity, processedData);
      const saved = await manager.save(existingEntity);

      if (callbacks?.afterUpdate) {
        await callbacks.afterUpdate(saved, manager);
      }

      return saved;
    });
  }

  softDelete<T extends ObjectLiteral>(
    entity: EntityTarget<T>,
    config: EntityQueryConfig,
    key: EntityKey,
    callbacks?: IDeleteEntityCallbacks<T>,
    options?: IEntityMutationOptions,
  ): Promise<T> {
    return this.getManager(entity).transaction(async (manager) => {
      const existingEntity = await this.require(
        entity,
        config,
        key,
        options,
        manager,
      );

      if (callbacks?.beforeDelete) {
        await callbacks.beforeDelete(existingEntity, manager);
      }

      this.stampDelete(manager.getRepository(entity), existingEntity);
      const saved = await manager.save(existingEntity);

      if (callbacks?.afterDelete) {
        await callbacks.afterDelete(saved, manager);
      }

      return saved;
    });
  }

  /** Inverse of {@link softDelete} — clears `deletedAt`/`deletedByUserId`. */
  restore<T extends ObjectLiteral>(
    entity: EntityTarget<T>,
    config: EntityQueryConfig,
    key: EntityKey,
    options?: IEntityMutationOptions,
  ): Promise<T> {
    return this.getManager(entity).transaction(async (manager) => {
      const existingEntity = await this.require(
        entity,
        config,
        key,
        { ...options, includeDeleted: true },
        manager,
      );

      const repo = manager.getRepository(entity);
      const row = existingEntity as Record<string, unknown>;
      row.deletedAt = null;
      if (this.hasColumn(repo, "deletedByUserId")) row.deletedByUserId = null;
      // Restoring is a change too — record who did it.
      Object.assign(row, this.stampUpdate(repo, {}));
      return manager.save(existingEntity);
    });
  }

  hardDelete<T extends ObjectLiteral>(
    entity: EntityTarget<T>,
    config: EntityQueryConfig,
    key: EntityKey,
    callbacks?: IDeleteEntityCallbacks<T>,
    options?: IEntityMutationOptions,
  ): Promise<void> {
    return this.getManager(entity).transaction(async (manager) => {
      const existingEntity = await this.require(
        entity,
        config,
        key,
        options,
        manager,
      );

      if (callbacks?.beforeDelete) {
        await callbacks.beforeDelete(existingEntity, manager);
      }

      await manager.remove(existingEntity);

      if (callbacks?.afterDelete) {
        await callbacks.afterDelete(existingEntity, manager);
      }
    });
  }

  softDeleteMany<T extends ObjectLiteral>(
    entity: EntityTarget<T>,
    config: EntityQueryConfig,
    keys: EntityKey[],
    options?: IEntityMutationOptions,
  ): Promise<number> {
    return this.getManager(entity).transaction(async (manager) => {
      let count = 0;
      for (const key of keys) {
        const row = await this.get(entity, config, key, options, manager);
        if (!row) continue;
        this.stampDelete(manager.getRepository(entity), row);
        await manager.save(row);
        count += 1;
      }
      return count;
    });
  }

  /** Merge per-call options onto `EntityQueryConfig` (call wins). */
  private mergeQueryOptions(
    config: EntityQueryConfig,
    options?: IEntityMutationOptions,
  ): {
    queryConfig: EntityQueryConfig;
    queryOptions?: IEntityMutationOptions;
  } {
    const includeDeleted =
      options?.includeDeleted === true || config.includeDeleted === true;
    const deletedOnly =
      !includeDeleted &&
      (options?.deletedOnly === true || config.deletedOnly === true);
    const skipPagination =
      options?.skipPagination === true || config.skipPagination === true;

    const queryConfig: EntityQueryConfig = {
      ...config,
      includeDeleted,
      deletedOnly,
      skipPagination,
      // Soft-delete scope is applied in applyQueryOptions via include/deletedOnly.
      excludeDeleted:
        includeDeleted || deletedOnly ? false : config.excludeDeleted,
    };

    // `access` / `skipTenantScope` config defaults are resolved in
    // `buildEntityQuery`, so direct callers get them too.
    return { queryConfig, queryOptions: options };
  }

  private hasColumn<T extends ObjectLiteral>(
    repo: Repository<T>,
    property: AuditColumn,
  ): boolean {
    return repo.metadata.columns.some(
      (column) => column.propertyName === property,
    );
  }

  /**
   * Fills audit columns from the request context, for entities that have them.
   * A value the caller set explicitly (including `null` for global/system
   * rows) always wins; `undefined` counts as "not set".
   */
  private stampAudit<T extends ObjectLiteral, D extends object>(
    repo: Repository<T>,
    data: D,
    columns: Partial<Record<AuditColumn, string | null>>,
  ): D {
    const row = data as Record<string, unknown>;
    const stamped: Record<string, unknown> = { ...row };
    for (const [column, value] of Object.entries(columns) as [
      AuditColumn,
      string | null,
    ][]) {
      if (!this.hasColumn(repo, column)) continue;
      if (row[column] !== undefined) continue;
      stamped[column] = value;
    }
    return stamped as D;
  }

  /** Create: tenant + creator (and first updater). */
  private stampCreate<T extends ObjectLiteral, D extends object>(
    repo: Repository<T>,
    data: D,
  ): D {
    const userId = RequestContext.get("userId") ?? null;
    return this.stampAudit(repo, data, {
      tenantId: RequestContext.get("tenantId") ?? null,
      createdByUserId: userId,
      updatedByUserId: userId,
    });
  }

  /**
   * Update: last updater. Without a user in context (jobs, listeners) the
   * previous value is kept rather than wiped.
   */
  private stampUpdate<T extends ObjectLiteral, D extends object>(
    repo: Repository<T>,
    data: D,
  ): D {
    const userId = RequestContext.get("userId");
    if (!userId) return data;
    return this.stampAudit(repo, data, { updatedByUserId: userId });
  }

  /** Soft delete: who deleted it (only on entities with the column). */
  private stampDelete<T extends ObjectLiteral>(
    repo: Repository<T>,
    row: T,
  ): void {
    const target = row as Record<string, unknown>;
    target.deletedAt = new Date();
    if (this.hasColumn(repo, "deletedByUserId")) {
      target.deletedByUserId = RequestContext.get("userId") ?? null;
    }
  }
}

type AuditColumn =
  | "tenantId"
  | "createdByUserId"
  | "updatedByUserId"
  | "deletedByUserId";
