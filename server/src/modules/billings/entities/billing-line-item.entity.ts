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

  /** `bigint` per production (via 1782228732489) — pg returns it as a string. */
  @Column({ type: "bigint", transformer: numericTransformer })
  quantity!: number;

  @Column({ type: "decimal", precision: 20, scale: 2, transformer: numericTransformer })
  unitPrice!: number;

  @Column({ type: "text", nullable: true })
  notes!: string | null;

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
