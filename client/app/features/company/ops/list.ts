import { createOps, pickOps } from "~/ops";
import { companyOpsCore } from "./core";
import { companyEditOps } from "./bundles";

/** The companies page: the list, editing a company, and delete / restore. */
export const companiesListOps = createOps({
  id: "companies-list",
  scope: "page",
  ops: [
    pickOps(companyOpsCore, [
      "listCompaniesPage",
      "deleteCompany",
      "restoreCompany",
    ]),
    // The edit form plus the country / province pickers it mounts.
    companyEditOps(),
  ],
});
