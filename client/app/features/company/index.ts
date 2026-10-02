/**
 * Companies — the value bag a business, a client and an integration each own
 * exactly one of. Read through the owning record; edited on its own endpoint.
 */
export { CompanySection } from "./view/company-section";
export { CompaniesSection } from "./view/companies-section";
export { companiesService } from "./api";
export { companyKeys } from "./query-keys";
export { companyOpsCore, companyEditOps, companiesListOps } from "./ops";
