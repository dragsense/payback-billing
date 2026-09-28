import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * New for payback-billing — no old Payback equivalent. Additive only:
 * `products` (catalog + stock on hand), `purchases` / `purchase_items`
 * (stock IN), `inventory_movements` (audit trail for every stock change,
 * including SALE_OUT deductions from billing line items).
 */
export class InventoryTables1784200000000 implements MigrationInterface {
  name = "InventoryTables1784200000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "products" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "tenantId" uuid,
        "createdByUserId" uuid,
        "updatedByUserId" uuid,
        "deletedByUserId" uuid,
        "deletedAt" TIMESTAMP WITH TIME ZONE,
        "name" character varying(255) NOT NULL,
        "sku" character varying(100),
        "description" text,
        "unit" character varying(50),
        "costPrice" numeric(20,2) NOT NULL DEFAULT 0,
        "unitPrice" numeric(20,2) NOT NULL DEFAULT 0,
        "quantityOnHand" numeric(20,2) NOT NULL DEFAULT 0,
        "reorderLevel" numeric(20,2),
        "isActive" boolean NOT NULL DEFAULT true,
        CONSTRAINT "PK_products_id" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`CREATE INDEX "IDX_products_tenant" ON "products" ("tenantId")`);

    await queryRunner.query(`
      CREATE TYPE "public"."purchases_status_enum" AS ENUM('PENDING', 'RECEIVED', 'CANCELLED')
    `);
    await queryRunner.query(`
      CREATE TABLE "purchases" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "tenantId" uuid,
        "createdByUserId" uuid,
        "updatedByUserId" uuid,
        "deletedByUserId" uuid,
        "deletedAt" TIMESTAMP WITH TIME ZONE,
        "supplierName" character varying(255),
        "reference" character varying(100),
        "purchaseDate" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "status" "public"."purchases_status_enum" NOT NULL DEFAULT 'PENDING',
        "totalAmount" numeric(20,2) NOT NULL DEFAULT 0,
        "notes" text,
        CONSTRAINT "PK_purchases_id" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`CREATE INDEX "IDX_purchases_tenant" ON "purchases" ("tenantId")`);

    await queryRunner.query(`
      CREATE TABLE "purchase_items" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "tenantId" uuid,
        "createdByUserId" uuid,
        "updatedByUserId" uuid,
        "deletedByUserId" uuid,
        "deletedAt" TIMESTAMP WITH TIME ZONE,
        "purchaseId" uuid NOT NULL,
        "productId" uuid NOT NULL,
        "quantity" numeric(20,2) NOT NULL,
        "unitCost" numeric(20,2) NOT NULL,
        "totalCost" numeric(20,2) NOT NULL,
        CONSTRAINT "PK_purchase_items_id" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`CREATE INDEX "IDX_purchase_items_tenant" ON "purchase_items" ("tenantId")`);
    await queryRunner.query(`CREATE INDEX "IDX_purchase_items_purchase" ON "purchase_items" ("purchaseId")`);

    await queryRunner.query(`
      CREATE TYPE "public"."inventory_movements_type_enum" AS ENUM('PURCHASE_IN', 'SALE_OUT', 'ADJUSTMENT')
    `);
    await queryRunner.query(`
      CREATE TABLE "inventory_movements" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "tenantId" uuid,
        "createdByUserId" uuid,
        "updatedByUserId" uuid,
        "deletedByUserId" uuid,
        "deletedAt" TIMESTAMP WITH TIME ZONE,
        "productId" uuid NOT NULL,
        "type" "public"."inventory_movements_type_enum" NOT NULL,
        "quantity" numeric(20,2) NOT NULL,
        "referenceType" character varying(50),
        "referenceId" uuid,
        "notes" text,
        "occurredAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_inventory_movements_id" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`CREATE INDEX "IDX_inventory_movements_tenant" ON "inventory_movements" ("tenantId")`);
    await queryRunner.query(`CREATE INDEX "IDX_inventory_movements_product" ON "inventory_movements" ("productId")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "inventory_movements"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "public"."inventory_movements_type_enum"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "purchase_items"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "purchases"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "public"."purchases_status_enum"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "products"`);
  }
}
