import { Column, Entity } from "typeorm";
import { EContactStatus } from "@payback-billing/contracts";
import { GeneralBaseEntity } from "../../../common/entities";

/** A website lead from the "get access" form, kept in the platform's tenant. */
@Entity("contacts")
export class ContactEntity extends GeneralBaseEntity {
  @Column({ type: "varchar", length: 100 })
  firstName!: string;

  @Column({ type: "varchar", length: 100, default: "" })
  lastName!: string;

  @Column({ type: "varchar", length: 255 })
  email!: string;

  @Column({ type: "varchar", length: 50, default: "" })
  phone!: string;

  @Column({ type: "varchar", length: 255, default: "" })
  businessName!: string;

  @Column({ type: "varchar", length: 100, default: "" })
  plan!: string;

  @Column({ type: "text", default: "" })
  message!: string;

  @Column({
    type: "enum",
    enum: EContactStatus,
    enumName: "contacts_status_enum",
    default: EContactStatus.NEW,
  })
  status!: EContactStatus;
}
