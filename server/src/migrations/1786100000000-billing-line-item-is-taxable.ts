import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * A billing is filed with one authority at a time (picked when it is sent),
 * so a line item only needs to say whether it is included in that filing —
 * not which authority it belongs to. Adds `isTaxable`, seeded from the
 * existing per-line `taxAuthority` (anything but NONE was being filed).
 * `taxAuthority` itself is left in place for historical rows.
 */
export class BillingLineItemIsTaxable1786100000000
  implements MigrationInterface
{
  name = "BillingLineItemIsTaxable1786100000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "billing_line_items"
      ADD COLUMN IF NOT EXISTS "isTaxable" boolean NOT NULL DEFAULT false
    `);
    await queryRunner.query(`
      UPDATE "billing_line_items"
      SET "isTaxable" = ("taxAuthority" <> 'NONE')
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "billing_line_items" DROP COLUMN IF EXISTS "isTaxable"
    `);
  }
}
