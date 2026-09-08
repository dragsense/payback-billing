import { Column, Entity } from "typeorm";
import { LookupValueEntity } from "./lookup-value.entity";

@Entity("sale_types")
export class SaleTypeEntity extends LookupValueEntity {
  @Column({ type: "varchar", length: 50, nullable: true })
  registeredSerialNo!: string | null;

  @Column({ type: "varchar", length: 50, nullable: true })
  unregisteredSerialNo!: string | null;

  /** FBR scenario rule ("buyer" | "tax"); null when the sale type has none. */
  @Column({ type: "varchar", length: 20, nullable: true })
  rule!: string | null;
}
