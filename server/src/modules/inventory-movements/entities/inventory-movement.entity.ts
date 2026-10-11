import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { EInventoryMovementType } from "@payback-billing/contracts";
// Type-only, with string relation targets below: the products and warehouses
// modules sit above this one and must not be imported at runtime.
import type { ProductEntity } from "../../products/entities/product.entity";
import type {
  WarehouseEntity,
  WarehouseLocationEntity,
} from "../../warehouses/entities";
import { BatchEntity } from "./batch.entity";
import { GeneralBaseEntity, numericTransformer } from "../../../common/entities";

/**
 * The stock ledger — one row for every change to stock, written by the
 * document that caused it (`StockLedgerService.post`). Rows are never edited
 * or deleted: a cancelled document adds reversing rows instead.
 */
@Entity("inventory_movements")
@Index(["productId"])
@Index(["productId", "warehouseId", "locationId", "occurredAt"])
@Index(["documentType", "referenceId"])
export class InventoryMovementEntity extends GeneralBaseEntity {
  @Column({ type: "uuid" })
  productId!: string;

  @Column({
    type: "enum",
    enum: EInventoryMovementType,
    enumName: "inventory_movements_type_enum",
  })
  type!: EInventoryMovementType;

  /** Always positive — direction is in `qtyIn` / `qtyOut`. */
  @Column({ type: "decimal", precision: 20, scale: 4, transformer: numericTransformer })
  quantity!: number;

  @Column({ type: "uuid", nullable: true })
  warehouseId!: string | null;

  @Column({ type: "uuid", nullable: true })
  locationId!: string | null;

  @Column({ type: "uuid", nullable: true })
  batchId!: string | null;

  /** The kind of document behind the row, e.g. `opening_stock`. */
  @Column({ type: "varchar", length: 50, nullable: true })
  documentType!: string | null;

  @Column({ type: "varchar", length: 50, nullable: true })
  documentNo!: string | null;

  @Column({ type: "decimal", precision: 20, scale: 4, default: 0, transformer: numericTransformer })
  qtyIn!: number;

  @Column({ type: "decimal", precision: 20, scale: 4, default: 0, transformer: numericTransformer })
  qtyOut!: number;

  /** Cost per base unit at the moment of the movement. */
  @Column({ type: "decimal", precision: 20, scale: 6, default: 0, transformer: numericTransformer })
  unitCost!: number;

  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  value!: number;

  /** Stock at this product + warehouse + rack + batch after the movement. */
  @Column({ type: "decimal", precision: 20, scale: 4, default: 0, transformer: numericTransformer })
  balanceAfter!: number;

  @Column({ type: "varchar", length: 50, nullable: true })
  referenceType!: string | null;

  @Column({ type: "uuid", nullable: true })
  referenceId!: string | null;

  @Column({ type: "text", nullable: true })
  notes!: string | null;

  @Column({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  occurredAt!: Date;

  @ManyToOne("ProductEntity")
  @JoinColumn({ name: "productId" })
  product?: ProductEntity;

  @ManyToOne("WarehouseEntity", { nullable: true })
  @JoinColumn({ name: "warehouseId" })
  warehouse?: WarehouseEntity | null;

  @ManyToOne("WarehouseLocationEntity", { nullable: true })
  @JoinColumn({ name: "locationId" })
  location?: WarehouseLocationEntity | null;

  @ManyToOne(() => BatchEntity, { nullable: true })
  @JoinColumn({ name: "batchId" })
  batch?: BatchEntity | null;
}
