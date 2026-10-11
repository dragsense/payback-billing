import { Column, Entity } from "typeorm";
import { GeneralBaseEntity } from "../../../common/entities";

/**
 * The running number for one kind of document in one business — `OS-00001`,
 * `OS-00002`, … One row per tenant and document type (unique in the
 * migration, where the nullable tenant is folded to a fixed id).
 */
@Entity("number_series")
export class NumberSeriesEntity extends GeneralBaseEntity {
  @Column({ type: "varchar", length: 50 })
  documentType!: string;

  @Column({ type: "varchar", length: 20 })
  prefix!: string;

  @Column({ type: "int", default: 1 })
  nextNumber!: number;

  @Column({ type: "int", default: 5 })
  padLength!: number;
}
