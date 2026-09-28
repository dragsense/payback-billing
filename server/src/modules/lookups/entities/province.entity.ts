import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { LookupValueEntity } from "./lookup-value.entity";
import { CountryEntity } from "./country.entity";

/**
 * Provinces, each belonging to a country.
 *
 * The only lookup with a link: the province picker is narrowed by the country
 * chosen above it, so `GET /provinces?countryId=…` has to be answerable. The
 * value itself is still matched literally by the tax authority, which is why the
 * seeded spellings are copied verbatim from Payback.
 */
@Entity("provinces")
@Index("idx_provinces_countryId", ["countryId"])
export class ProvinceEntity extends LookupValueEntity {
  @Column({ type: "uuid", nullable: true })
  countryId!: string | null;

  @ManyToOne(() => CountryEntity, { onDelete: "CASCADE", nullable: true })
  @JoinColumn({ name: "countryId" })
  country?: CountryEntity | null;
}
