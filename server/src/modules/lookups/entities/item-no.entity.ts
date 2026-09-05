import { Entity } from "typeorm";
import { LookupValueEntity } from "./lookup-value.entity";

@Entity("item_nos")
export class ItemNoEntity extends LookupValueEntity {}
