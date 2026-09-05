import { Entity } from "typeorm";
import { LookupValueEntity } from "./lookup-value.entity";

@Entity("sros")
export class SroEntity extends LookupValueEntity {}
