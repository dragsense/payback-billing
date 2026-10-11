import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { GeneralBaseEntity, numericTransformer } from "../../../common/entities";
import { PurchaseEntity } from "../../purchases/entities";
import type { SupplierPaymentEntity } from "./supplier-payment.entity";

/** Part of a payment set against one purchase invoice. */
@Entity("supplier_payment_allocations")
@Index(["supplierPaymentId"])
@Index(["purchaseId"])
export class SupplierPaymentAllocationEntity extends GeneralBaseEntity {
  @Column({ type: "uuid" })
  supplierPaymentId!: string;

  @ManyToOne(
    "SupplierPaymentEntity",
    (payment: SupplierPaymentEntity) => payment.allocations,
    { onDelete: "CASCADE" },
  )
  @JoinColumn({ name: "supplierPaymentId" })
  supplierPayment?: SupplierPaymentEntity;

  @Column({ type: "uuid" })
  purchaseId!: string;

  @ManyToOne(() => PurchaseEntity)
  @JoinColumn({ name: "purchaseId" })
  purchase?: PurchaseEntity;

  @Column({ type: "decimal", precision: 20, scale: 2, transformer: numericTransformer })
  amount!: number;
}
