import { Entity } from "typeorm";
import { LookupValueEntity } from "./lookup-value.entity";

@Entity("hs_codes")
export class HsCodeEntity extends LookupValueEntity {}
