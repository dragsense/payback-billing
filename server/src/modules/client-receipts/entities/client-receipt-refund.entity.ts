import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { EPaymentMethod } from "@payback-billing/contracts";
import { GeneralBaseEntity, numericTransformer } from "../../../common/entities";
import type { ClientReceiptEntity } from "./client-receipt.entity";

/**
 * Part of a receipt's advance paid back to the client, out of a cash account.
 * Final once made — the receipt itself only has its refunded amount moved.
 */
@Entity("client_receipt_refunds")
@Index(["clientReceiptId"])
@Index(["cashAccountId"])
export class ClientReceiptRefundEntity extends GeneralBaseEntity {
  @Column({ type: "uuid" })
  clientReceiptId!: string;

  @ManyToOne(
    "ClientReceiptEntity",
    (receipt: ClientReceiptEntity) => receipt.refunds,
    { onDelete: "CASCADE" },
  )
  @JoinColumn({ name: "clientReceiptId" })
  clientReceipt?: ClientReceiptEntity;

  @Column({ type: "varchar", length: 50 })
  documentNo!: string;

  @Column({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  refundDate!: Date;

  @Column({ type: "varchar", length: 30, default: EPaymentMethod.CASH })
  method!: EPaymentMethod;

  @Column({ type: "varchar", length: 50, nullable: true })
  chequeNo!: string | null;

  @Column({ type: "varchar", length: 100, nullable: true })
  reference!: string | null;

  /** The cash or bank account the money left. */
  @Column({ type: "uuid" })
  cashAccountId!: string;

  @Column({ type: "decimal", precision: 20, scale: 2, transformer: numericTransformer })
  amount!: number;

  @Column({ type: "text" })
  reason!: string;
}
