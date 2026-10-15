import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { GeneralBaseEntity, numericTransformer } from "../../../common/entities";
import { SupplierEntity } from "../../suppliers/entities";

/**
 * One line of the input tax register — written when a purchase invoice is
 * posted (and removed if it is cancelled), so the tax on it can be claimed
 * and matched with the tax authority. A posted purchase return writes a negative line.
 */
@Entity("input_tax_records")
@Index(["purchaseId"])
@Index(["tenantId", "taxPeriod"])
export class InputTaxRecordEntity extends GeneralBaseEntity {
  /** The invoice — or, on a return's line, the invoice it names, if any. */
  @Column({ type: "uuid", nullable: true })
  purchaseId!: string | null;

  /** Set on the negative line a purchase return writes. */
  @Column({ type: "uuid", nullable: true })
  purchaseReturnId!: string | null;

  @Column({ type: "uuid", nullable: true })
  supplierId!: string | null;

  @ManyToOne(() => SupplierEntity, { nullable: true })
  @JoinColumn({ name: "supplierId" })
  supplier?: SupplierEntity | null;

  @Column({ type: "varchar", length: 20, nullable: true })
  supplierNtn!: string | null;

  @Column({ type: "varchar", length: 20, nullable: true })
  supplierStrn!: string | null;

  @Column({ type: "varchar", length: 100, nullable: true })
  supplierInvoiceNo!: string | null;

  @Column({ type: "date", nullable: true })
  supplierInvoiceDate!: string | null;

  /** Value excluding tax. */
  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  value!: number;

  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  salesTaxAmount!: number;

  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  furtherTaxAmount!: number;

  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  extraTaxAmount!: number;

  /** Federal excise duty on the invoice. */
  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  fedAmount!: number;

  /** Sales tax kept back from the supplier, to be deposited by the business. */
  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  salesTaxWithheldAmount!: number;

  /** The tax month the invoice falls in, `YYYY-MM`. */
  @Column({ type: "varchar", length: 7 })
  taxPeriod!: string;

  @Column({ type: "boolean", default: false })
  isClaimed!: boolean;

  @Column({ type: "boolean", default: false })
  isMatchedWithTaxAuthority!: boolean;
}
