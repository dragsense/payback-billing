import { Injectable, Logger, OnApplicationBootstrap } from "@nestjs/common";
import { InjectDataSource } from "@nestjs/typeorm";
import {
  DataSource,
  QueryFailedError,
  type MigrationInterface,
  type QueryRunner,
} from "typeorm";

/**
 * Postgres error codes for "the thing this migration would create/add
 * already exists" — safe to treat as already-applied rather than fatal.
 * (duplicate_column, duplicate_table, duplicate_object, duplicate_index/pkey)
 */
const ALREADY_EXISTS_CODES = new Set(["42701", "42P07", "42710", "42P16"]);

@Injectable()
export class MigrationsRunnerService implements OnApplicationBootstrap {
  private readonly logger = new Logger(MigrationsRunnerService.name);

  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async onApplicationBootstrap(): Promise<void> {
    const tableName = this.dataSource.options.migrationsTableName ?? "migrations";
    await this.dataSource.query(`
      CREATE TABLE IF NOT EXISTS "${tableName}" (
        "id" SERIAL PRIMARY KEY,
        "timestamp" bigint NOT NULL,
        "name" varchar NOT NULL
      )
    `);

    const appliedRows: Array<{ name: string }> = await this.dataSource.query(
      `SELECT "name" FROM "${tableName}"`,
    );
    const applied = new Set(appliedRows.map((row) => row.name));

    const migrationClasses = (this.dataSource.options.migrations ??
      []) as Array<new () => MigrationInterface>;

    for (const MigrationClass of migrationClasses) {
      const instance = new MigrationClass();
      const name = instance.name ?? MigrationClass.name;
      if (applied.has(name)) continue;

      await this.runOne(instance, name, tableName);
    }
  }

  private async runOne(
    instance: MigrationInterface,
    name: string,
    tableName: string,
  ): Promise<void> {
    const runner: QueryRunner = this.dataSource.createQueryRunner();
    await runner.connect();
    await runner.startTransaction();
    try {
      await instance.up(runner);
      await runner.query(
        `INSERT INTO "${tableName}" ("timestamp", "name") VALUES ($1, $2)`,
        [this.extractTimestamp(name), name],
      );
      await runner.commitTransaction();
      this.logger.log(`Applied migration ${name}`);
    } catch (error) {
      await runner.rollbackTransaction();
      const code =
        error instanceof QueryFailedError
          ? (error.driverError as { code?: string } | undefined)?.code
          : undefined;
      if (code && ALREADY_EXISTS_CODES.has(code)) {
        this.logger.warn(
          `Skipping ${name} — target already exists (pg ${code}); marking applied`,
        );
        await this.dataSource.query(
          `INSERT INTO "${tableName}" ("timestamp", "name") VALUES ($1, $2)`,
          [this.extractTimestamp(name), name],
        );
      } else {
        throw error;
      }
    } finally {
      await runner.release();
    }
  }

  private extractTimestamp(name: string): number {
    const match = name.match(/(\d+)$/);
    return match ? Number(match[1]) : Date.now();
  }
}
