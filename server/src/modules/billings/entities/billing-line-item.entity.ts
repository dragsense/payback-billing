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

  @Column({ type: "decimal", precision: 20, scale: 2, transformer: numericTransformer })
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
}
