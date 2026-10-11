import { Column, Entity, OneToMany } from "typeorm";
import { GeneralBaseEntity } from "../../../common/entities";
import { WarehouseLocationEntity } from "./warehouse-location.entity";

/** A warehouse or branch stock is held in. */
@Entity("warehouses")
export class WarehouseEntity extends GeneralBaseEntity {
  @Column({ type: "varchar", length: 30 })
  code!: string;

  @Column({ type: "varchar", length: 255 })
  name!: string;

  @Column({ type: "varchar", length: 500, nullable: true })
  address!: string | null;

  @Column({ type: "varchar", length: 100, nullable: true })
  city!: string | null;

  /** Where stock goes when a document names no warehouse. One per business. */
  @Column({ type: "boolean", default: false })
  isDefault!: boolean;

  @Column({ type: "boolean", default: true })
  isActive!: boolean;

  @OneToMany(() => WarehouseLocationEntity, (location) => location.warehouse)
  locations?: WarehouseLocationEntity[];
}
