/** How the gateway resolves tenant context. */
export enum EAppMode {
  SINGLE_USER = "single_user",
  SINGLE_DOMAIN_TENANT = "single_domain_tenant",
  DOMAIN_TENANT = "domain_tenant",
}

/** Database isolation mode (middleware only for now — no multi-DB routing). */
export enum EDbMode {
  SINGLE = "single",
  MULTI = "multi",
}
