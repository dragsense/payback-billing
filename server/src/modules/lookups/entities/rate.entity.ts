import { Entity } from "typeorm";
import { LookupValueEntity } from "./lookup-value.entity";

@Entity("rates")
export class RateEntity extends LookupValueEntity {}
