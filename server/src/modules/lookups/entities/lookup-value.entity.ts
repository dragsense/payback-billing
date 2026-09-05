import { Column, Index } from "typeorm";
import { GeneralBaseEntity } from "../../../common/entities";

/** Shared columns for lookup catalog rows. Unique when not soft-deleted (DB partial index). */
export abstract class LookupValueEntity extends GeneralBaseEntity {
  @Index()
  @Column({ type: "varchar", length: 255 })
  value!: string;

  @Column({ type: "boolean", default: false })
  isSystem!: boolean;
}
