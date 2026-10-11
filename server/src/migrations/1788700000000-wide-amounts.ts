import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Money columns that were narrower than the rest.
 *
 * Billings, line items, purchases and stock already hold amounts as
 * `numeric(20,2)`. Plan prices and fees stopped at `numeric(10,2)` (just under
 * 100 million) and staff pay at `numeric(12,2)`, so a large figure that a
 * billing accepts was refused there. These now match.
 *
 * Only money is widened. Percentages and rates (`taxRate`, `discount`,
 * `extraTax`, …) keep their size — they are not amounts.
 *
 * Widening a numeric never rewrites or rounds a stored value.
 */
const COLUMNS: [table: string, column: string, narrow: string][] = [
  ["subscriptions", "price", "numeric(10,2)"],
  ["subscriptions", "integrationFee", "numeric(10,2)"],
  ["clientSubscriptions", "price", "numeric(10,2)"],
  ["clientSubscriptions", "calculatedPrice", "numeric(10,2)"],
  ["clientSubscriptions", "signupFee", "numeric(10,2)"],
  ["clientSubscriptions", "cancellationFee", "numeric(10,2)"],
  ["staff", "salary", "numeric(12,2)"],
  ["staff_payments", "amount", "numeric(12,2)"],
  ["staff_payments", "totalAmount", "numeric(12,2)"],
];

export class WideAmounts1788700000000 implements MigrationInterface {
  name = "WideAmounts1788700000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const [table, column] of COLUMNS) {
      await queryRunner.query(
        `ALTER TABLE "${table}" ALTER COLUMN "${column}" TYPE numeric(20,2)`,
      );
    }
  }

  /** Fails, rather than truncates, if a value no longer fits the old size. */
  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const [table, column, narrow] of [...COLUMNS].reverse()) {
      await queryRunner.query(
        `ALTER TABLE "${table}" ALTER COLUMN "${column}" TYPE ${narrow}`,
      );
    }
  }
}
