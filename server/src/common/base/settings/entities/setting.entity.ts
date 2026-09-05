import { Column, Entity, Index } from "typeorm";
import { ESettingType } from "@payback-billing/contracts";
import { GeneralBaseEntity } from "../../../entities";

@Entity("settings")
@Index(["entityId", "key"], { unique: true })
export class SettingEntity extends GeneralBaseEntity {
  @Column({ type: "varchar" })
  entityId!: string;

  @Column({ type: "varchar", length: 100 })
  key!: string;

  @Column({ type: "text" })
  value!: string;

  @Column({
    type: "enum",
    enum: ESettingType,
    default: ESettingType.STRING,
  })
  type!: ESettingType;

  @Column({ type: "text", nullable: true })
  description?: string;

  @Column({ type: "boolean", default: false })
  isPublic!: boolean;

  @Column({ type: "boolean", default: true })
  isEditable!: boolean;
}
