import { registerAs } from "@nestjs/config";

/**
 * Where invoices are filed with the tax authorities. Payback kept the FBR
 * pair under its `billing` config; PRA joins them here.
 *
 * Every URL defaults to the authority's sandbox, so an environment that names
 * nothing can never file a real invoice by accident. Production sets them.
 */
export type TaxAuthoritiesConfig = {
  fbr: {
    /** Digital Invoicing: post an invoice. */
    postApi: string;
    /** Digital Invoicing: validate an invoice without posting it. */
    validateApi: string;
  };
  pra: {
    /** Invoice monitoring, cloud posting. */
    postApi: string;
    /** The public page an invoice is verified on — printed as its QR code. */
    verifyUrl: string;
  };
};

export default registerAs(
  "taxAuthorities",
  (): TaxAuthoritiesConfig => ({
    fbr: {
      postApi:
        process.env.FBR_POST_API ||
        "https://gw.fbr.gov.pk/di_data/v1/di/postinvoicedata_sb",
      validateApi:
        process.env.FBR_VALIDATE_API ||
        "https://gw.fbr.gov.pk/di_data/v1/di/validateinvoicedata_sb",
    },
    pra: {
      postApi:
        process.env.PRA_POST_API ||
        "https://ims.pral.com.pk/ims/sandbox/api/Live/PostData",
      verifyUrl:
        process.env.PRA_VERIFY_URL ||
        "https://reg.pra.punjab.gov.pk/IMSFiscalReport/SearchPOSInvoice_Report.aspx",
    },
  }),
);
