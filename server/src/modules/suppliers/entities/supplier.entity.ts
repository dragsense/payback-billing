import { Column, Entity } from "typeorm";
import {
  ESubscriptionBillingCurrency,
  EIntegrationType,
  ESupplierFilerStatus,
  ESupplierStatus,
  ESupplierType,
} from "@payback-billing/contracts";
import { GeneralBaseEntity, numericTransformer } from "../../../common/entities";

/** Who the business buys from. Independent of products. */
@Entity("suppliers")
export class SupplierEntity extends GeneralBaseEntity {
  @Column({ type: "varchar", length: 30 })
  code!: string;

  @Column({ type: "varchar", length: 255 })
  name!: string;

  @Column({
    type: "enum",
    enum: ESupplierType,
    enumName: "suppliers_type_enum",
    default: ESupplierType.LOCAL_VENDOR,
  })
  type!: ESupplierType;

  @Column({ type: "varchar", length: 255, nullable: true })
  contactPerson!: string | null;

  @Column({ type: "varchar", length: 30, nullable: true })
  phone!: string | null;

  @Column({ type: "varchar", length: 30, nullable: true })
  phoneAlt!: string | null;

  @Column({ type: "varchar", length: 255, nullable: true })
  email!: string | null;

  @Column({ type: "varchar", length: 500, nullable: true })
  address!: string | null;

  @Column({ type: "varchar", length: 100, nullable: true })
  city!: string | null;

  @Column({ type: "varchar", length: 100, nullable: true })
  province!: string | null;

  @Column({ type: "varchar", length: 20, nullable: true })
  ntn!: string | null;

  @Column({ type: "varchar", length: 20, nullable: true })
  cnic!: string | null;

  @Column({ type: "varchar", length: 20, nullable: true })
  strn!: string | null;

  @Column({ type: "text", array: true, default: () => "'{}'" })
  registeredWith!: EIntegrationType[];

  @Column({
    type: "enum",
    enum: ESupplierFilerStatus,
    enumName: "suppliers_filerstatus_enum",
    default: ESupplierFilerStatus.UNKNOWN,
  })
  filerStatus!: ESupplierFilerStatus;

  @Column({ type: "date", nullable: true })
  lastAtlCheckDate!: string | null;

  @Column({ type: "int", default: 0 })
  paymentTermsDays!: number;

  @Column({ type: "decimal", precision: 20, scale: 2, nullable: true, transformer: numericTransformer })
  creditLimit!: number | null;

  @Column({ type: "varchar", length: 3, default: ESubscriptionBillingCurrency.PKR })
  currency!: ESubscriptionBillingCurrency;

  @Column({ type: "varchar", length: 255, nullable: true })
  bankName!: string | null;

  @Column({ type: "varchar", length: 255, nullable: true })
  accountTitle!: string | null;

  @Column({ type: "varchar", length: 34, nullable: true })
  iban!: string | null;

  /** What the business already owed this supplier on day one. */
  @Column({ type: "decimal", precision: 20, scale: 2, default: 0, transformer: numericTransformer })
  openingBalance!: number;

  /** The currency the opening balance is in. */
  @Column({ type: "varchar", length: 3, default: "PKR" })
  openingBalanceCurrency!: string;

  @Column({
    type: "enum",
    enum: ESupplierStatus,
    enumName: "suppliers_status_enum",
    default: ESupplierStatus.ACTIVE,
  })
  status!: ESupplierStatus;
}
