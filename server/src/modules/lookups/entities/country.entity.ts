import { Entity } from "typeorm";
import { LookupValueEntity } from "./lookup-value.entity";

/**
 * Countries. Payback kept country as free text on the company; it is a catalogue
 * here so provinces can hang off it and the two pickers can agree.
 */
@Entity("countries")
export class CountryEntity extends LookupValueEntity {}
