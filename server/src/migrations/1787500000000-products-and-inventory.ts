import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Stock: products, purchases and the movement ledger.
 *
 * All new — Payback billed for services only, so none of this has data to carry
 * across. A billing line item may now point at a product (`productId`, added
 * with the billing changes), and selling one writes a `SALE_OUT` movement, which
 * is why `quantityOnHand` is a stored running total rather than a view over the
 * ledger.
 */
export class ProductsAndInventory1787500000000 implements MigrationInterface {
  name = "ProductsAndInventory1787500000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    const base = `
      "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
      "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
      "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
      "tenantId" uuid,
      "createdByUserId" uuid,
      "updatedByUserId" uuid,
      "deletedByUserId" uuid,
      "deletedAt" TIMESTAMP WITH TIME ZONE`;

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "products" (${base},
        "name" character varying(255) NOT NULL,
        "sku" character varying(100),
        "description" text,
        "unit" character varying(50),
        "costPrice" numeric(20,2) NOT NULL DEFAULT '0',
        "unitPrice" numeric(20,2) NOT NULL DEFAULT '0',
        "quantityOnHand" numeric(20,2) NOT NULL DEFAULT '0',
        "reorderLevel" numeric(20,2),
        "isActive" boolean NOT NULL DEFAULT true,
        CONSTRAINT "PK_products" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_products_tenantId" ON "products" ("tenantId")
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "public"."purchases_status_enum"
          AS ENUM('PENDING', 'RECEIVED', 'CANCELLED');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "purchases" (${base},
        "supplierName" character varying(255),
        "reference" character varying(100),
        "purchaseDate" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "status" "public"."purchases_status_enum" NOT NULL DEFAULT 'PENDING',
        "totalAmount" numeric(20,2) NOT NULL DEFAULT '0',
        "notes" text,
        CONSTRAINT "PK_purchases" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_purchases_tenantId" ON "purchases" ("tenantId")
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "purchase_items" (${base},
        "purchaseId" uuid NOT NULL,
        "productId" uuid NOT NULL,
        "quantity" numeric(20,2) NOT NULL,
        "unitCost" numeric(20,2) NOT NULL,
        "totalCost" numeric(20,2) NOT NULL,
        CONSTRAINT "PK_purchase_items" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_purchase_items_tenantId"
        ON "purchase_items" ("tenantId")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_purchase_items_purchaseId"
        ON "purchase_items" ("purchaseId")
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "purchase_items"
          ADD CONSTRAINT "FK_purchase_items_purchaseId"
          FOREIGN KEY ("purchaseId") REFERENCES "purchases"("id")
          ON DELETE CASCADE ON UPDATE NO ACTION;
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "purchase_items"
          ADD CONSTRAINT "FK_purchase_items_productId"
          FOREIGN KEY ("productId") REFERENCES "products"("id")
          ON DELETE NO ACTION ON UPDATE NO ACTION;
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);

    // The ledger behind every change to `quantityOnHand`.
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "public"."inventory_movements_type_enum"
          AS ENUM('PURCHASE_IN', 'SALE_OUT', 'ADJUSTMENT');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "inventory_movements" (${base},
        "productId" uuid NOT NULL,
        "type" "public"."inventory_movements_type_enum" NOT NULL,
        "quantity" numeric(20,2) NOT NULL,
        "referenceType" character varying(50),
        "referenceId" uuid,
        "notes" text,
        "occurredAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_inventory_movements" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_inventory_movements_tenantId"
        ON "inventory_movements" ("tenantId")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_inventory_movements_productId"
        ON "inventory_movements" ("productId")
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "inventory_movements"
          ADD CONSTRAINT "FK_inventory_movements_productId"
          FOREIGN KEY ("productId") REFERENCES "products"("id")
          ON DELETE CASCADE ON UPDATE NO ACTION;
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);

    // A sold line item points at the product it came from.
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "billing_line_items"
          ADD CONSTRAINT "FK_billing_line_items_productId"
          FOREIGN KEY ("productId") REFERENCES "products"("id")
          ON DELETE SET NULL ON UPDATE NO ACTION;
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "billing_line_items"
      DROP CONSTRAINT IF EXISTS "FK_billing_line_items_productId"
    `);
    await queryRunner.query(`DROP TABLE IF EXISTS "inventory_movements"`);
    await queryRunner.query(
      `DROP TYPE IF EXISTS "public"."inventory_movements_type_enum"`,
    );
    await queryRunner.query(`DROP TABLE IF EXISTS "purchase_items"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "purchases"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "public"."purchases_status_enum"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "products"`);
  }
}
