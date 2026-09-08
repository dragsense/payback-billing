import { Column, Entity, OneToMany } from "typeorm";
import { EPurchaseStatus } from "@payback-billing/contracts";
import { GeneralBaseEntity, numericTransformer } from "../../../common/entities";
import { PurchaseItemEntity } from "./purchase-item.entity";

/** New for payback-billing — purchase order (stock IN). */
@Entity("purchases")
export class PurchaseEntity extends GeneralBaseEntity {
  @Column({ type: "varchar", length: 255, nullable: true })
  supplierName!: string | null;

  @Column({ type: "varchar", length: 100, nullable: true })
  reference!: string | null;

  @Column({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  purchaseDate!: Date;

  @Column({
    type: "enum",
    enum: EPurchaseStatus,
    enumName: "purchases_status_enum",
    default: EPurchaseStatus.PENDING,
  })
  status!: EPurchaseStatus;

  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  totalAmount!: number;

  @Column({ type: "text", nullable: true })
  notes!: string | null;

  @OneToMany(() => PurchaseItemEntity, (item) => item.purchase, {
    cascade: true,
  })
  items?: PurchaseItemEntity[];
}
