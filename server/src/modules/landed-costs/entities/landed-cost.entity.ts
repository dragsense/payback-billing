import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
} from "typeorm";
import {
  ELandedCostChargeType,
  ELandedCostMethod,
  ELandedCostStatus,
} from "@payback-billing/contracts";
import { GeneralBaseEntity, numericTransformer } from "../../../common/entities";
import { GoodsReceiptEntity } from "../../goods-receipts/entities";
import { ProductEntity } from "../../products/entities";
import { PurchaseEntity } from "../../purchases/entities";

/** Freight, duty and other charges added to what received goods cost. */
@Entity("landed_costs")
export class LandedCostEntity extends GeneralBaseEntity {
  @Column({ type: "varchar", length: 50 })
  documentNo!: string;

  @Column({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  costDate!: Date;

  /** The goods the charges are on: a goods receipt, or a purchase bill. */
  @Column({ type: "uuid", nullable: true })
  goodsReceiptId!: string | null;

  @ManyToOne(() => GoodsReceiptEntity, { nullable: true })
  @JoinColumn({ name: "goodsReceiptId" })
  goodsReceipt?: GoodsReceiptEntity | null;

  @Column({ type: "uuid", nullable: true })
  purchaseId!: string | null;

  @ManyToOne(() => PurchaseEntity, { nullable: true })
  @JoinColumn({ name: "purchaseId" })
  purchase?: PurchaseEntity | null;

  @Column({
    type: "enum",
    enum: ELandedCostMethod,
    enumName: "landed_costs_method_enum",
    default: ELandedCostMethod.VALUE,
  })
  method!: ELandedCostMethod;

  /** The currency the charges are in. */
  @Column({ type: "varchar", length: 3, default: "PKR" })
  currency!: string;

  /** Its rate to the base currency on the document date; `null` in the base currency. */
  @Column({ type: "decimal", precision: 18, scale: 6, nullable: true, transformer: numericTransformer })
  conversionRate!: number | null;

  /** The charges added up, in the document's currency. */
  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  totalAmount!: number;

  @Column({
    type: "enum",
    enum: ELandedCostStatus,
    enumName: "landed_costs_status_enum",
    default: ELandedCostStatus.DRAFT,
  })
  status!: ELandedCostStatus;

  @Column({ type: "text", nullable: true })
  notes!: string | null;

  @Column({ type: "timestamptz", nullable: true })
  postedAt!: Date | null;

  @Column({ type: "uuid", nullable: true })
  postedByUserId!: string | null;

  @Column({ type: "timestamptz", nullable: true })
  cancelledAt!: Date | null;

  @Column({ type: "uuid", nullable: true })
  cancelledByUserId!: string | null;

  @Column({ type: "text", nullable: true })
  cancelReason!: string | null;

  @OneToMany(() => LandedCostChargeEntity, (charge) => charge.landedCost)
  charges?: LandedCostChargeEntity[];

  @OneToMany(
    () => LandedCostAllocationEntity,
    (allocation) => allocation.landedCost,
  )
  allocations?: LandedCostAllocationEntity[];
}

@Entity("landed_cost_charges")
@Index(["landedCostId"])
export class LandedCostChargeEntity extends GeneralBaseEntity {
  @Column({ type: "uuid" })
  landedCostId!: string;

  @ManyToOne(() => LandedCostEntity, (landedCost) => landedCost.charges, {
    onDelete: "CASCADE",
  })
  @JoinColumn({ name: "landedCostId" })
  landedCost?: LandedCostEntity;

  @Column({
    type: "enum",
    enum: ELandedCostChargeType,
    enumName: "landed_cost_charges_type_enum",
  })
  type!: ELandedCostChargeType;

  @Column({ type: "varchar", length: 255, nullable: true })
  description!: string | null;

  /** In the document's currency. */
  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  amount!: number;
}

/** What one received line was given of the charges — written when posted. */
@Entity("landed_cost_allocations")
@Index(["landedCostId"])
export class LandedCostAllocationEntity extends GeneralBaseEntity {
  @Column({ type: "uuid" })
  landedCostId!: string;

  @ManyToOne(() => LandedCostEntity, (landedCost) => landedCost.allocations, {
    onDelete: "CASCADE",
  })
  @JoinColumn({ name: "landedCostId" })
  landedCost?: LandedCostEntity;

  @Column({ type: "uuid" })
  productId!: string;

  @ManyToOne(() => ProductEntity)
  @JoinColumn({ name: "productId" })
  product?: ProductEntity;

  @Column({ type: "uuid" })
  warehouseId!: string;

  /** What was received on the line, in base units. */
  @Column({ type: "decimal", precision: 20, scale: 4, default: 0, transformer: numericTransformer })
  quantity!: number;

  /** The line's share of the charges, in the base currency. */
  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  allocatedAmount!: number;

  /** How much of that went into stock cost — less when some had already left stock. */
  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  capitalisedAmount!: number;
}
