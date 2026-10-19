import type { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Billing line quantity and unit price keep 8 decimals. At 2 decimals a price
 * like 65.216024 was saved as 65.22, which on a large quantity put the line
 * thousands off. Widening only — every stored value fits unchanged.
 */
export class LineItemDecimals1792500000000 implements MigrationInterface {
  name = "LineItemDecimals1792500000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "billing_line_items"
      ALTER COLUMN "quantity" TYPE numeric(24,8),
      ALTER COLUMN "unitPrice" TYPE numeric(24,8)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "billing_line_items"
      ALTER COLUMN "quantity" TYPE numeric(20,2),
      ALTER COLUMN "unitPrice" TYPE numeric(20,2)
    `);
  }
}
