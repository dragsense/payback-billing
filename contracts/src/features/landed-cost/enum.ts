/**
 * Matches DB `landed_costs_status_enum`. A draft can be edited or deleted; a
 * posted one has raised what its goods cost and can only be cancelled.
 */
export enum ELandedCostStatus {
  DRAFT = "DRAFT",
  POSTED = "POSTED",
  CANCELLED = "CANCELLED",
}

/** What the charges are shared out by. Matches DB `landed_costs_method_enum`. */
export enum ELandedCostMethod {
  /** In proportion to each line's value — the usual choice. */
  VALUE = "VALUE",
  QUANTITY = "QUANTITY",
  /** By weight; every product on the document needs one. */
  WEIGHT = "WEIGHT",
}

/** Matches DB `landed_cost_charges_type_enum`. */
export enum ELandedCostChargeType {
  FREIGHT = "FREIGHT",
  CUSTOMS_DUTY = "CUSTOMS_DUTY",
  CLEARING = "CLEARING",
  LOADING = "LOADING",
  OTHER = "OTHER",
}
