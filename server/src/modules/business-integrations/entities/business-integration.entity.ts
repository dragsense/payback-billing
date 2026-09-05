import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
} from "typeorm";
import { EIntegrationType } from "@payback-billing/contracts";
import { GeneralBaseEntity } from "../../../common/entities";
import { BusinessEntity } from "../../../common/base/business/entities/business.entity";

@Entity("business_integrations")
@Index(["businessId", "type"], { unique: true })
export class BusinessIntegrationEntity extends GeneralBaseEntity {
  @Column({ type: "uuid" })
  businessId!: string;

  @Column({
    type: "enum",
    enum: EIntegrationType,
    enumName: "business_integrations_type_enum",
  })
  type!: EIntegrationType;

  @Column({ type: "boolean", default: true })
  isEnabled!: boolean;

  @Column({ type: "varchar", length: 512, nullable: true, select: false })
  token!: string | null;

  @ManyToOne(() => BusinessEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "businessId" })
  business?: BusinessEntity;
}
