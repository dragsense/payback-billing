import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { GeneralBaseEntity, numericTransformer } from "../../../common/entities";
import { BillingEntity } from "../../billings/entities";
import type { ClientReceiptEntity } from "./client-receipt.entity";

/** Part of a receipt set against one invoice. */
@Entity("client_receipt_allocations")
@Index(["clientReceiptId"])
@Index(["billingId"])
export class ClientReceiptAllocationEntity extends GeneralBaseEntity {
  @Column({ type: "uuid" })
  clientReceiptId!: string;

  @ManyToOne(
    "ClientReceiptEntity",
    (receipt: ClientReceiptEntity) => receipt.allocations,
    { onDelete: "CASCADE" },
  )
  @JoinColumn({ name: "clientReceiptId" })
  clientReceipt?: ClientReceiptEntity;

  @Column({ type: "uuid" })
  billingId!: string;

  @ManyToOne(() => BillingEntity)
  @JoinColumn({ name: "billingId" })
  billing?: BillingEntity;

  @Column({ type: "decimal", precision: 20, scale: 2, transformer: numericTransformer })
  amount!: number;
}
