import { Entity } from "typeorm";
import { LookupValueEntity } from "./lookup-value.entity";

@Entity("uoms")
export class UomEntity extends LookupValueEntity {}
