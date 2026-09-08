import { Column, Entity, Index } from "typeorm";
import { EInventoryMovementType } from "@payback-billing/contracts";
import { GeneralBaseEntity, numericTransformer } from "../../../common/entities";

/** New for payback-billing — audit trail for every stock change. */
@Entity("inventory_movements")
@Index(["productId"])
export class InventoryMovementEntity extends GeneralBaseEntity {
  @Column({ type: "uuid" })
  productId!: string;

  @Column({
    type: "enum",
    enum: EInventoryMovementType,
    enumName: "inventory_movements_type_enum",
  })
  type!: EInventoryMovementType;

  /** Always positive — direction is implied by `type`. */
  @Column({ type: "decimal", precision: 20, scale: 2, transformer: numericTransformer })
  quantity!: number;

  @Column({ type: "varchar", length: 50, nullable: true })
  referenceType!: string | null;

  @Column({ type: "uuid", nullable: true })
  referenceId!: string | null;

  @Column({ type: "text", nullable: true })
  notes!: string | null;

  @Column({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  occurredAt!: Date;
}
