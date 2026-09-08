import type { Logger } from "@nestjs/common";
import type { ObjectLiteral, Repository } from "typeorm";
import { IsNull } from "typeorm";

const SEED_CHUNK = 500;

/**
 * Insert missing lookup values as system rows (idempotent).
 * Caller must gate on `SEED_ENABLED` / `app.seedEnabled` before invoking.
 */
export async function seedLookupValues<T extends ObjectLiteral & {
  value: string;
  isSystem: boolean;
}>(
  repo: Repository<T>,
  values: readonly string[],
  logger: Logger,
  label: string,
): Promise<void> {
  if (values.length === 0) return;

  const existing = await repo.find({
    select: ["value"] as (keyof T)[],
    where: { deletedAt: IsNull() } as never,
  });
  const have = new Set(
    existing.map((row) => String((row as { value: string }).value)),
  );
  const missing = [...new Set(values.map(String))].filter((v) => !have.has(v));
  if (missing.length === 0) {
    logger.log(`${label}: seed up to date (${have.size} rows)`);
    return;
  }

  for (let i = 0; i < missing.length; i += SEED_CHUNK) {
    const chunk = missing.slice(i, i + SEED_CHUNK);
    await repo.insert(
      chunk.map((value) => ({ value, isSystem: true }) as never),
    );
  }
  logger.log(`${label}: seeded ${missing.length} new rows`);
}

export type SaleTypeScenarioMap = Record<
  string,
  { registered: string; unregistered: string; rule?: "buyer" | "tax" }
>;

/**
 * Insert missing sale-type values as system rows, carrying FBR scenario
 * serial numbers from the scenario map. Idempotent (diffs on `value`),
 * same pattern as `seedLookupValues` but with the extra serial columns.
 * Caller must gate on `SEED_ENABLED` / `app.seedEnabled` before invoking.
 */
export async function seedSaleTypes<T extends ObjectLiteral & {
  value: string;
  isSystem: boolean;
  registeredSerialNo: string | null;
  unregisteredSerialNo: string | null;
  rule: string | null;
}>(
  repo: Repository<T>,
  scenarioMap: SaleTypeScenarioMap,
  logger: Logger,
  label: string,
): Promise<void> {
  const entries = Object.entries(scenarioMap);
  if (entries.length === 0) return;

  const existing = await repo.find({
    select: ["value"] as (keyof T)[],
    where: { deletedAt: IsNull() } as never,
  });
  const have = new Set(
    existing.map((row) => String((row as { value: string }).value)),
  );
  const missing = entries.filter(([value]) => !have.has(value));
  if (missing.length === 0) {
    logger.log(`${label}: seed up to date (${have.size} rows)`);
    return;
  }

  for (let i = 0; i < missing.length; i += SEED_CHUNK) {
    const chunk = missing.slice(i, i + SEED_CHUNK);
    await repo.insert(
      chunk.map(
        ([value, scenario]) =>
          ({
            value,
            isSystem: true,
            registeredSerialNo: scenario.registered,
            unregisteredSerialNo: scenario.unregistered,
            rule: scenario.rule ?? null,
          }) as never,
      ),
    );
  }
  logger.log(`${label}: seeded ${missing.length} new rows`);
}
