import { Column, Entity, JoinColumn, ManyToOne, OneToMany } from "typeorm";
import { EOpeningStockStatus } from "@payback-billing/contracts";
import { GeneralBaseEntity, numericTransformer } from "../../../common/entities";
import { WarehouseEntity } from "../../warehouses/entities";
import { OpeningStockItemEntity } from "./opening-stock-item.entity";

/** The stock a business starts with — quantities and costs on day one. */
@Entity("opening_stocks")
export class OpeningStockEntity extends GeneralBaseEntity {
  @Column({ type: "varchar", length: 50 })
  documentNo!: string;

  @Column({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  documentDate!: Date;

  @Column({ type: "uuid" })
  warehouseId!: string;

  @ManyToOne(() => WarehouseEntity)
  @JoinColumn({ name: "warehouseId" })
  warehouse?: WarehouseEntity;

  @Column({
    type: "enum",
    enum: EOpeningStockStatus,
    enumName: "opening_stocks_status_enum",
    default: EOpeningStockStatus.DRAFT,
  })
  status!: EOpeningStockStatus;

  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  totalValue!: number;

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

  @OneToMany(() => OpeningStockItemEntity, (item) => item.openingStock)
  items?: OpeningStockItemEntity[];
}
