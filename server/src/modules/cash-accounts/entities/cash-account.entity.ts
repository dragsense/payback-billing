import { Column, Entity } from "typeorm";
import { ECashAccountType } from "@payback-billing/contracts";
import { GeneralBaseEntity, numericTransformer } from "../../../common/entities";

/**
 * A place the business keeps money — a cash box, a bank account, a wallet.
 * What is in it is not stored: it is the opening balance plus the receipts
 * into it less the payments out of it.
 */
@Entity("cash_accounts")
export class CashAccountEntity extends GeneralBaseEntity {
  @Column({ type: "varchar", length: 100 })
  name!: string;

  @Column({ type: "varchar", length: 10, default: ECashAccountType.CASH })
  type!: ECashAccountType;

  /** The currency every amount in the account is in. */
  @Column({ type: "varchar", length: 3, default: "PKR" })
  currency!: string;

  @Column({ type: "varchar", length: 100, nullable: true })
  bankName!: string | null;

  @Column({ type: "varchar", length: 60, nullable: true })
  accountNo!: string | null;

  /** What was in it on the day it was added. */
  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  openingBalance!: number;

  @Column({ type: "boolean", default: true })
  isActive!: boolean;
}
