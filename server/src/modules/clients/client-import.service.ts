import { Injectable, OnModuleInit } from "@nestjs/common";
import {
  EClientType,
  EDataImportFieldType,
  EBackupType,
  EDataImportType,
  createClientSchema,
  type IClient,
} from "@payback-billing/contracts";
import { CompaniesService } from "../companies";
import {
  DataImportRegistry,
  ImportSkipped,
  type TImportContext,
  type TImportFieldDef,
  type TImportOutcome,
  type TImportRow,
} from "../data-imports";
import { ClientsService } from "./clients.service";

const { NUMBER } = EDataImportFieldType;

const FIELDS: TImportFieldDef[] = [
  { key: "firstName", label: "First name", required: true, example: "Ahmed", aliases: ["name", "contact name", "client name"] },
  { key: "lastName", label: "Last name", hint: "Blank repeats the first name", example: "Khan", aliases: ["surname"] },
  { key: "email", label: "Email", required: true, example: "ahmed@example.com", aliases: ["email address"] },
  { key: "clientType", label: "Client type", hint: Object.values(EClientType).join(" / "), example: EClientType.B2B, aliases: ["type"] },
  { key: "companyName", label: "Company name", example: "Khan Enterprises", aliases: ["company", "business name"] },
  { key: "ntn", label: "NTN / CNIC", hint: "7 characters, or a 13-digit CNIC — no dashes", example: "1234567", aliases: ["ntn", "cnic", "registration no"] },
  { key: "strn", label: "STRN" },
  { key: "companyAddress", label: "Address", aliases: ["company address"] },
  { key: "companyPhoneNumber", label: "Phone", aliases: ["phone number", "mobile", "company phone"] },
  { key: "companyProvince", label: "Province", example: "Punjab" },
  { key: "companyCountry", label: "Country", example: "Pakistan" },
  { key: "paymentTermsDays", label: "Payment terms (days)", type: NUMBER, example: "30", aliases: ["payment terms", "credit days"] },
  { key: "creditLimit", label: "Credit limit", type: NUMBER },
  { key: "openingBalance", label: "Opening balance", type: NUMBER },
];

const COMPANY_KEYS = [
  "companyName",
  "ntn",
  "strn",
  "companyAddress",
  "companyPhoneNumber",
  "companyProvince",
  "companyCountry",
];

/** Clients in and out of a sheet — registered with the shared importer. */
@Injectable()
export class ClientImportService implements OnModuleInit {
  constructor(
    private readonly registry: DataImportRegistry,
    private readonly clients: ClientsService,
    private readonly companies: CompaniesService,
  ) {}

  onModuleInit(): void {
    this.registry.register({
      type: EDataImportType.CLIENTS,
      noun: "clients",
      fields: FIELDS,
      importRecord: (rows, context) => this.importRecord(rows[0], context),
      backup: {
        type: EBackupType.CLIENTS,
        title: "Clients backup",
        count: async () => (await this.clients.list({ page: 1, limit: 1 })).total,
        rows: () => this.exportRows(),
      },
    });
  }

  /**
   * Each row is a new client: its portal user and, when the row names one,
   * its company. A row whose NTN or email already belongs to a client of
   * this business is skipped, with that reason — an import never rewrites,
   * or doubles, a client that exists. The client, its user and its company
   * are written together, so a row that fails leaves nothing half-made.
   */
  private async importRecord(
    row: TImportRow,
    context: TImportContext,
  ): Promise<TImportOutcome> {
    const values = row.values as Record<string, string | number | null>;
    const firstName = String(values.firstName);

    const ntn = values.ntn
      ? String(values.ntn).replace(/-/g, "").toUpperCase()
      : null;
    if (ntn && (await this.companies.findBuyerByNtn(ntn, context.tenantId))) {
      throw new ImportSkipped(`A client with NTN "${ntn}" already exists`);
    }
    const email = String(values.email);
    if (await this.companies.findBuyerByContact({ email }, context.tenantId)) {
      throw new ImportSkipped(`A client with email "${email}" already exists`);
    }

    const company = Object.fromEntries(
      COMPANY_KEYS.filter((key) => values[key] !== null).map((key) => [
        key,
        key === "ntn"
          ? String(values[key]).replace(/-/g, "").toUpperCase()
          : values[key],
      ]),
    );
    // A row with only a person's name still gets a company to bill.
    if (Object.keys(company).length && !company.companyName) {
      company.companyName = [firstName, values.lastName].filter(Boolean).join(" ");
    }

    await this.clients.create(
      createClientSchema.parse({
        user: {
          mode: "new",
          firstName,
          lastName: values.lastName ?? firstName,
          email: values.email,
        },
        ...(values.clientType !== null
          ? { clientType: String(values.clientType).trim().toUpperCase().replace(/[\s-]+/g, "_") }
          : {}),
        ...(Object.keys(company).length ? { company } : {}),
        ...(values.paymentTermsDays !== null
          ? { paymentTermsDays: values.paymentTermsDays }
          : {}),
        ...(values.creditLimit !== null ? { creditLimit: values.creditLimit } : {}),
        ...(values.openingBalance !== null
          ? { openingBalance: values.openingBalance }
          : {}),
      }),
    );
    return "created";
  }

  private async exportRows(): Promise<Record<string, unknown>[]> {
    const rows: IClient[] = [];
    for (let page = 1; ; page += 1) {
      const result = await this.clients.list({
        page,
        limit: 100,
        _relations: ["user", "company"],
      });
      rows.push(...result.data);
      if (!result.hasNextPage) break;
    }
    return rows.map((client) => {
      const company = (client as { company?: Record<string, unknown> | null })
        .company;
      return {
        firstName: client.user?.firstName ?? null,
        lastName: client.user?.lastName ?? null,
        email: client.user?.email ?? null,
        clientType: client.clientType ?? null,
        ...Object.fromEntries(
          COMPANY_KEYS.map((key) => [key, company?.[key] ?? null]),
        ),
        paymentTermsDays: client.paymentTermsDays ?? null,
        creditLimit: client.creditLimit ?? null,
        openingBalance: client.openingBalance ?? null,
      };
    });
  }
}
