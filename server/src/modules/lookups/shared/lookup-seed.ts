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
