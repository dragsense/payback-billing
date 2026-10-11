import { Column, Entity, Index } from "typeorm";
import { GeneralBaseEntity } from "../../../common/entities";

/** A batch of a batch-tracked product, with the dates printed on it. */
@Entity("batches")
@Index(["productId"])
export class BatchEntity extends GeneralBaseEntity {
  @Column({ type: "uuid" })
  productId!: string;

  @Column({ type: "varchar", length: 100 })
  batchNo!: string;

  @Column({ type: "date", nullable: true })
  mfgDate!: string | null;

  @Column({ type: "date", nullable: true })
  expiryDate!: string | null;
}
