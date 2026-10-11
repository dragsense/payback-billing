import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { GeneralBaseEntity } from "../../../common/entities";
import type { WarehouseEntity } from "./warehouse.entity";

/** A rack or bin inside a warehouse. */
@Entity("warehouse_locations")
@Index(["warehouseId"])
export class WarehouseLocationEntity extends GeneralBaseEntity {
  @Column({ type: "uuid" })
  warehouseId!: string;

  @ManyToOne(
    "WarehouseEntity",
    (warehouse: WarehouseEntity) => warehouse.locations,
    { onDelete: "CASCADE" },
  )
  @JoinColumn({ name: "warehouseId" })
  warehouse?: WarehouseEntity;

  @Column({ type: "varchar", length: 50 })
  code!: string;

  @Column({ type: "varchar", length: 255, nullable: true })
  name!: string | null;

  @Column({ type: "boolean", default: true })
  isActive!: boolean;
}
