/**
 * The business-facing endpoints we document for API keys — a curated list,
 * deliberately not the internal Swagger reference. Only controllers marked
 * `@AllowApiKey()` on the server (clients, companies, billings) accept keys,
 * and every route on them is listed here. Samples follow the contract schemas
 * and the services' return values; keep them in step when those change.
 */
export type ApiEndpoint = {
  method: "GET" | "POST" | "PATCH" | "DELETE";
  path: string;
  summary: string;
  /** One line on when to use it, or a limit worth knowing. */
  note?: string;
  query?: string;
  body?: string;
  response?: string;
};

export type ApiEndpointGroup = { title: string; endpoints: ApiEndpoint[] };

const json = (value: unknown) => JSON.stringify(value, null, 2);

const ID = "3f1c2a9e-7b4d-4e2a-9c1f-5a6b7c8d9e0f";
const COMPANY_ID = "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d";
const USER_ID = "9e8d7c6b-5a4f-4e3d-2c1b-0a9f8e7d6c5b";
const ACCOUNT_ID = "5c4b3a29-1807-4f6e-9d8c-7b6a5f4e3d2c";
const AT = "2026-10-20T09:30:00.000Z";

/** `querySchema` — shared by every list. */
const LIST_QUERY = [
  "page=1            # default 1",
  "limit=20          # 1–100, default 10",
  "search=acme",
  "sortBy=createdAt",
  "sortOrder=DESC    # ASC | DESC",
  "deleted=true      # only deleted rows, to restore",
];

const query = (...lines: string[]) => lines.join("\n");

const MESSAGE = (message: string) => json({ message });

const page = <T>(row: T) =>
  json({
    data: [row],
    total: 1,
    page: 1,
    limit: 20,
    lastPage: 1,
    hasNextPage: false,
    hasPrevPage: false,
  });

const COMPANY_FIELDS = {
  companyName: "Acme Traders",
  ntn: "1234567-8",
  strn: "32-77-8761-234-56",
  companyAddress: "12 Mall Road, Lahore",
  companyPhoneNumber: "+92 300 1234567",
  companyEmail: "accounts@acme.pk",
  companyProvince: "Punjab",
  companyCountry: "Pakistan",
  bankNotes: null,
  integrationType: "FBR",
  isRegistered: true,
};

const COMPANY = {
  id: COMPANY_ID,
  type: "buyer",
  userId: USER_ID,
  ...COMPANY_FIELDS,
  createdAt: AT,
  updatedAt: AT,
};

const CLIENT = {
  id: ID,
  clientType: "B2B",
  companyId: COMPANY_ID,
  portalAccess: true,
  canCancelSubscription: false,
  user: {
    id: USER_ID,
    firstName: "Sara",
    lastName: "Khan",
    email: "sara@acme.pk",
    isActive: true,
  },
  company: COMPANY,
  createdAt: AT,
  updatedAt: AT,
};

const CREDENTIALS = { email: "sara@acme.pk", password: "generated-once" };

const LINE_ITEM = {
  description: "Consulting — October",
  quantity: 10,
  unitPrice: 150,
  isTaxable: true,
  notes: null,
  productId: null,
  warehouseId: null,
};

const BILLING = {
  id: ID,
  title: "October services",
  invoiceRef: "INV-2026-0042",
  type: "Sale Invoice",
  status: "PENDING",
  companyId: COMPANY_ID,
  billingCurrency: "PKR",
  amount: 1770,
  paidAmount: 0,
  taxRate: 18,
  issueDate: "2026-10-20",
  dueDate: "2026-11-19",
  notes: null,
  createdAt: AT,
  updatedAt: AT,
};

const BILLING_DETAIL = {
  ...BILLING,
  lineItems: [{ id: "…", ...LINE_ITEM }],
  company: COMPANY,
};

const OUTSTANDING_ROW = {
  id: ID,
  invoiceRef: "INV-2026-0042",
  title: "October services",
  issueDate: "2026-10-20",
  dueDate: "2026-11-19",
  amount: 1770,
  paidAmount: 500,
  outstandingAmount: 1270,
  currency: "PKR",
};

const OUTSTANDING_SUMMARY = json({
  totalOutstanding: [
    { billingCurrency: "PKR", totalAmount: 125000, totalCount: 3 },
    { billingCurrency: "USD", totalAmount: 900, totalCount: 1 },
  ],
  totalOutstandingCount: 4,
});

const STATUS_CHANGE = json({
  message: "Raised in error   # optional reason, max 255",
  metadata: null,
});

const INTEGRATION_OPTION = {
  type: "FBR",
  currency: "PKR",
  conversionRate: null,
  companyName: "Your business",
  ntn: "7654321-0",
  status: null,
  submittedAt: null,
  invoices: null,
  sandboxStatus: null,
  sandboxSubmittedAt: null,
};

export const API_ENDPOINT_GROUPS: ApiEndpointGroup[] = [
  {
    title: "Clients",
    endpoints: [
      {
        method: "GET",
        path: "/clients",
        summary: "List clients",
        query: query(
          ...LIST_QUERY,
          "clientType=B2B    # B2B | B2C | …",
          "isActive=true",
          "createdAt=2026-01-01&createdAt=2026-01-31",
        ),
        response: page(CLIENT),
      },
      {
        method: "GET",
        path: "/clients/stats",
        summary: "Client totals",
        note: "Takes the same filters as the list.",
        response: json({ total: 42, active: 40, inactive: 2, portalAccess: 30 }),
      },
      {
        method: "GET",
        path: "/clients/:id",
        summary: "Get one client",
        response: json(CLIENT),
      },
      {
        method: "GET",
        path: "/clients/:id/company",
        summary: "A client's company",
        response: json(COMPANY),
      },
      {
        method: "POST",
        path: "/clients",
        summary: "Create a client",
        note: 'user.mode "existing" takes a userId; "new" creates the login and returns its password once.',
        body: json({
          user: { mode: "new", firstName: "Sara", lastName: "Khan", email: "sara@acme.pk" },
          clientType: "B2B",
          company: COMPANY_FIELDS,
          portalAccess: true,
          canCancelSubscription: false,
        }),
        response: json({ message: "Client created successfully", credentials: CREDENTIALS }),
      },
      {
        method: "PATCH",
        path: "/clients/:id",
        summary: "Update a client",
        note: "Send only what changes.",
        body: json({
          user: { firstName: "Sara", lastName: "Ahmed" },
          clientType: "B2B",
          company: { companyPhoneNumber: "+92 321 7654321" },
          portalAccess: false,
        }),
        response: MESSAGE("Client updated successfully"),
      },
      {
        method: "PATCH",
        path: "/clients/:id/activate",
        summary: "Activate a client's login",
        response: MESSAGE("Client activated successfully"),
      },
      {
        method: "PATCH",
        path: "/clients/:id/deactivate",
        summary: "Deactivate a client's login",
        response: MESSAGE("Client deactivated successfully. 0 schedule(s) cancelled."),
      },
      {
        method: "DELETE",
        path: "/clients/:id",
        summary: "Delete a client",
        response: MESSAGE("Client removed successfully. 0 schedule(s) cancelled."),
      },
      {
        method: "PATCH",
        path: "/clients/:id/restore",
        summary: "Restore a deleted client",
        response: MESSAGE("Client restored successfully"),
      },
    ],
  },
  {
    title: "Companies",
    endpoints: [
      {
        method: "GET",
        path: "/companies",
        summary: "List companies",
        query: query(
          ...LIST_QUERY,
          "type=buyer        # buyer | seller",
          `userId=${USER_ID}   # one owner's companies`,
          "createdAt=2026-01-01&createdAt=2026-01-31",
        ),
        response: page(COMPANY),
      },
      {
        method: "GET",
        path: "/companies/stats",
        summary: "Company totals",
        note: "Takes the same filters as the list.",
        response: json({ total: 12, sellers: 1, buyers: 11, registered: 9 }),
      },
      {
        method: "GET",
        path: "/companies/:id",
        summary: "Get one company",
        response: json(COMPANY),
      },
      {
        method: "POST",
        path: "/companies",
        summary: "Create a company",
        note: 'owner.mode "existing" takes a userId; "new" creates the login and returns its password once.',
        body: json({
          owner: { mode: "existing", userId: USER_ID },
          type: "buyer",
          ...COMPANY_FIELDS,
        }),
        response: json({ message: "Company created successfully", id: COMPANY_ID }),
      },
      {
        method: "PATCH",
        path: "/companies/:id",
        summary: "Update a company",
        note: "Send only what changes. removeCompanyLogo: true clears the logo.",
        body: json({ companyAddress: "45 Gulberg III, Lahore", integrationType: "PRA" }),
        response: json(COMPANY),
      },
      {
        method: "DELETE",
        path: "/companies/:id",
        summary: "Delete a company",
        response: json(COMPANY),
      },
      {
        method: "PATCH",
        path: "/companies/:id/restore",
        summary: "Restore a deleted company",
        response: json(COMPANY),
      },
    ],
  },
  {
    title: "Invoices",
    endpoints: [
      {
        method: "GET",
        path: "/billings",
        summary: "List invoices",
        query: query(
          ...LIST_QUERY,
          `companyId=${COMPANY_ID}`,
          `companyUserId=${USER_ID}   # every company one user owns`,
          "status=PENDING    # PENDING | PAID | PARTIALLY_PAID | OVERDUE | CANCELLED | …",
          "type=Sale Invoice # Sale Invoice | Credit Note | Debit Note | STWH",
          "creditStatus=OPEN # credit notes: OPEN | PARTIALLY_USED | USED",
          "billingCurrency=PKR",
          "amountMin=1000&amountMax=50000",
          "issueDate=2026-10-01&issueDate=2026-10-31",
          "dueDate=2026-11-01&dueDate=2026-11-30",
          `sourceBillingId=${ID}   # credit notes raised against one invoice`,
        ),
        response: page(BILLING),
      },
      {
        method: "GET",
        path: "/billings/stats",
        summary: "Invoice totals",
        note: "Takes the same filters as the list.",
        response: json({ total: 120, paid: 80, pending: 30, overdue: 10 }),
      },
      {
        method: "GET",
        path: "/billings/preview-invoice-number",
        summary: "Next invoice number",
        response: json({ invoiceNumber: "INV-2026-0043" }),
      },
      {
        method: "GET",
        path: "/billings/:id",
        summary: "Get one invoice",
        note: "With its line items and company.",
        response: json(BILLING_DETAIL),
      },
      {
        method: "GET",
        path: "/billings/:id/history",
        summary: "Invoice history",
        query: query("page=1", "limit=20"),
        response: page({
          id: "…",
          billingId: ID,
          action: "CREATED",
          source: "api",
          message: null,
          metadata: null,
          occurredAt: AT,
        }),
      },
      {
        method: "GET",
        path: "/billings/:id/invoice",
        summary: "Get the invoice document",
        query: query(
          "type=FBR            # optional: FBR | PRA — the copy filed with that authority",
          "environment=SANDBOX # optional: SANDBOX | PRODUCTION — that account's numbers",
        ),
        response: "The invoice as a printable HTML page (text/html).",
      },
      {
        method: "POST",
        path: "/billings",
        summary: "Create an invoice",
        note: "amount is never sent — it is the line items' total. Blank invoiceRef takes the next number.",
        body: json({
          title: "October services",
          companyId: COMPANY_ID,
          type: "Sale Invoice",
          issueDate: "2026-10-20",
          dueDate: "2026-11-19",
          billingCurrency: "PKR",
          conversionRate: null,
          taxRate: 18,
          invoiceRef: null,
          externalRef: "ERP-10042",
          description: null,
          notes: "Thank you for your business.",
          discount: null,
          extraTax: null,
          furtherTax: null,
          stWithheldAtSource: null,
          bedTax: null,
          fedPayable: null,
          hsCode: null,
          uoM: null,
          saleType: null,
          sroNo: null,
          itemNo: null,
          lineItems: [LINE_ITEM],
          integrationTypes: ["FBR"],
          taxFilingRates: [],
          sourceBillingId: null,
          returnsGoods: true,
        }),
        response: json({
          message: "Billing created successfully",
          id: ID,
          warnings: ["Consulting — October: sold more than in stock"],
        }),
      },
      {
        method: "PATCH",
        path: "/billings/:id",
        summary: "Update an invoice",
        note: "Send only what changes. Line items and type are refused here.",
        body: json({
          title: "October services (revised)",
          dueDate: "2026-11-30",
          invoiceRef: null,
          notes: "Revised terms",
        }),
        response: MESSAGE("Billing updated successfully"),
      },
      {
        method: "PATCH",
        path: "/billings/:id/line-items",
        summary: "Replace the line items",
        note: "Replaces all lines; at least one.",
        body: json({ lineItems: [LINE_ITEM] }),
        response: MESSAGE("Line items updated successfully"),
      },
      {
        method: "PATCH",
        path: "/billings/:id/notes",
        summary: "Update notes",
        body: json({ notes: "Paid by bank transfer." }),
        response: MESSAGE("Notes updated successfully"),
      },
      {
        method: "PATCH",
        path: "/billings/:id/documents",
        summary: "Attach supporting files",
        note: "Ids of uploaded files, up to 10; replaces the list.",
        body: json({ documentIds: [ID] }),
        response: MESSAGE("Billing documents updated successfully"),
      },
      {
        method: "POST",
        path: "/billings/:id/duplicate",
        summary: "Duplicate an invoice",
        note: "Omit companyId to keep the same client.",
        body: json({ title: "November services", invoiceRef: null, companyId: COMPANY_ID }),
        response: json({ message: "Billing duplicated successfully", id: ID }),
      },
      {
        method: "POST",
        path: "/billings/:id/send-email",
        summary: "Email the invoice",
        note: "Blank to sends it to the company's owner.",
        body: json({ to: "accounts@acme.pk", message: "Please find your invoice attached." }),
        response: MESSAGE("Invoice email sent successfully"),
      },
      {
        method: "PATCH",
        path: "/billings/:id/cancel",
        summary: "Cancel an invoice",
        body: STATUS_CHANGE,
        response: MESSAGE("Billing cancelled successfully"),
      },
      {
        method: "PATCH",
        path: "/billings/:id/refund",
        summary: "Mark an invoice refunded",
        body: STATUS_CHANGE,
        response: MESSAGE("Billing refunded successfully"),
      },
      {
        method: "PATCH",
        path: "/billings/:id/fail",
        summary: "Mark an invoice failed",
        body: STATUS_CHANGE,
        response: MESSAGE("Billing marked as failed"),
      },
      {
        method: "DELETE",
        path: "/billings/:id",
        summary: "Delete an invoice",
        response: MESSAGE("Billing deleted successfully"),
      },
      {
        method: "PATCH",
        path: "/billings/:id/restore",
        summary: "Restore a deleted invoice",
        response: MESSAGE("Billing restored successfully"),
      },
    ],
  },
  {
    title: "Credit notes",
    endpoints: [
      {
        method: "GET",
        path: "/billings/:id/returnable",
        summary: "What can still be returned on an invoice",
        note: "Use before raising a credit note with sourceBillingId.",
        response: json([
          {
            id: "…",
            description: "Consulting — October",
            productId: null,
            unitPrice: 150,
            isTaxable: true,
            soldQuantity: 10,
            returnedQuantity: 2,
            returnableQuantity: 8,
          },
        ]),
      },
      {
        method: "PATCH",
        path: "/billings/:id/apply-credit",
        summary: "Set a credit note against an invoice",
        note: ":id is the credit note; billingId the invoice it pays.",
        body: json({ billingId: ID }),
        response: MESSAGE("1,770 set against invoice INV-2026-0042"),
      },
      {
        method: "POST",
        path: "/billings/:id/refund-credit",
        summary: "Pay a credit note's credit back to the client",
        body: json({
          amount: 500,
          refundDate: "2026-10-20",
          method: "BANK_TRANSFER   # CASH | CARD | BANK_TRANSFER | CHECK | EASYPAISA | JAZZCASH | …",
          cashAccountId: ACCOUNT_ID,
          chequeNo: null,
          reference: "TRX-88213",
          reason: "Client asked for the balance back",
        }),
        response: MESSAGE("500 refunded to the client"),
      },
    ],
  },
  {
    title: "Receivables",
    endpoints: [
      {
        method: "GET",
        path: "/billings/company/:companyId/outstanding",
        summary: "What a company still owes, per currency",
        response: OUTSTANDING_SUMMARY,
      },
      {
        method: "GET",
        path: "/billings/outstanding",
        summary: "A company's unpaid invoices",
        query: query(`companyId=${COMPANY_ID}   # required`, "currency=PKR      # optional"),
        response: json([OUTSTANDING_ROW]),
      },
      {
        method: "GET",
        path: "/billings/outstanding/page",
        summary: "A company's unpaid invoices, paginated",
        query: query(
          `companyId=${COMPANY_ID}   # required`,
          "currency=PKR",
          "page=1",
          "limit=20          # 1–100",
          "search=INV-2026",
        ),
        response: page(OUTSTANDING_ROW),
      },
      {
        method: "GET",
        path: "/billings/company/:companyId/export/receivable-aging",
        summary: "Receivable-aging sheet for a company",
        response:
          "An .xlsx download: invoice, email, amount, status, issue and due dates, days past due and aging bucket (Not Due, 0-30, 31-60, 61-90, 90+).",
      },
    ],
  },
  {
    title: "Tax authorities",
    endpoints: [
      {
        method: "GET",
        path: "/billings/integrations",
        summary: "Authorities a new invoice can be filed with",
        response: json([INTEGRATION_OPTION]),
      },
      {
        method: "GET",
        path: "/billings/:id/integrations",
        summary: "An invoice's authorities and filing status",
        response: json([
          {
            ...INTEGRATION_OPTION,
            status: "SUBMITTED   # SUBMITTED | SKIPPED | FAILED | null (never sent)",
            submittedAt: AT,
            invoices: ["7654321DI1729412345678"],
          },
        ]),
      },
      {
        method: "POST",
        path: "/billings/:id/send-integration",
        summary: "Send an invoice to a tax authority",
        note: "VERIFY only checks it (sandbox). conversionRate when the authority files in another currency.",
        body: json({
          type: "FBR              # FBR | PRA",
          environment: "PRODUCTION # SANDBOX | PRODUCTION",
          action: "SUBMIT          # VERIFY | SUBMIT (default)",
          conversionRate: 278.5,
        }),
        response: json({
          message: "Sent to FBR (7654321DI1729412345678)   # or \"FBR verified the invoice\" for VERIFY",
          status: "SUBMITTED",
          verified: true,
        }),
      },
    ],
  },
];
