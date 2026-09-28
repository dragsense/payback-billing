/**
 * Which side of an invoice a company stands on.
 *
 * `BUYER` is the default and covers everything that gets billed: a **client**
 * company (the buyer on a business's invoices) and a **business** company (the
 * buyer on ours). Those are the companies the billing recipient picker offers
 * and the Excel import resolves an NTN to.
 *
 * `SELLER` is only an **integration** company — the tax identity a business
 * files under with FBR or PRA.
 */
export enum ECompanyType {
  SELLER = "seller",
  BUYER = "buyer",
}
