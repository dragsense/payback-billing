import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { ETaxAuthority } from "@payback-billing/contracts";
import { GeneralBaseEntity, numericTransformer } from "../../../common/entities";
import { BillingEntity } from "./billing.entity";

/**
 * Production `billing_line_items` (Payback) + `taxAuthority`/`productId`
 * deltas — replaces the old single-authority `isFbrTaxable` boolean since a
 * business may file with FBR, PRA, or neither per line.
 */
@Entity("billing_line_items")
@Index(["billingId"])
export class BillingLineItemEntity extends GeneralBaseEntity {
  @Column({ type: "uuid", nullable: true })
  billingId!: string | null;

  @ManyToOne(() => BillingEntity, { onDelete: "CASCADE", nullable: true })
  @JoinColumn({ name: "billingId" })
  billing?: BillingEntity | null;

  @Column({ type: "varchar", length: 500 })
  description!: string;

  /** `numeric(20,2)` (via 1782600000000) — decimal quantities such as weights. */
  @Column({ type: "decimal", precision: 20, scale: 2, transformer: numericTransformer })
  quantity!: number;

  /** `numeric(24,8)` (initial migration) — prices such as 65.216024 are kept whole. */
  @Column({ type: "decimal", precision: 24, scale: 8, transformer: numericTransformer })
  unitPrice!: number;

  @Column({ type: "text", nullable: true })
  notes!: string | null;

  /**
   * Whether this line goes to the tax authority with the invoice. A billing
   * is filed with one authority at a time (chosen when it is sent), so the
   * line only says in or out. `taxAuthority` below is the legacy per-line
   * column, kept for historical rows.
   */
  @Column({ type: "boolean", default: false })
  isTaxable!: boolean;

  @Column({
    type: "enum",
    enum: ETaxAuthority,
    enumName: "billing_line_items_taxauthority_enum",
    default: ETaxAuthority.NONE,
  })
  taxAuthority!: ETaxAuthority;

  /** Optional link to inventory — set to deduct stock on billing creation. */
  @Column({ type: "uuid", nullable: true })
  productId!: string | null;

  /**
   * Set when the line moved stock: the warehouse it left (or, on a credit
   * note, came back to). `null` on a line that moved nothing — every line from
   * before the business turned inventory on.
   */
  @Column({ type: "uuid", nullable: true })
  warehouseId!: string | null;

  /** What one unit cost when the stock moved. */
  @Column({ type: "decimal", precision: 20, scale: 6, nullable: true, transformer: numericTransformer })
  unitCost!: number | null;

  /** Cost of goods sold for the line — `quantity × unitCost`. */
  @Column({ type: "decimal", precision: 20, scale: 2, nullable: true, transformer: numericTransformer })
  costAmount!: number | null;

  /** When the line's stock was put back (invoice cancelled, refunded or deleted). */
  @Column({ type: "timestamptz", nullable: true })
  stockReturnedAt!: Date | null;

  /** On a credit note: the invoice line the goods are coming back from. */
  @Column({ type: "uuid", nullable: true })
  sourceLineItemId!: string | null;

}
