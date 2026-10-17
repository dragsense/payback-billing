import {
  BadRequestException,
  Injectable,
  Logger,
  OnModuleInit,
} from "@nestjs/common";
import {
  EClientReceiptStatus,
  EResource,
  ESupplierPaymentStatus,
  cashAccountListQuerySchema,
  filtersFromListSchema,
  type ICashAccount,
  type ICashBook,
  type ICashBookEntry,
  type IMessageResponse,
  type IPaginatedResponse,
  type TCashAccountListQuery,
  type TCashBookQuery,
  type TCreateCashAccountData,
  type TCreateCashAccountResponse,
  type TUpdateCashAccountData,
} from "@payback-billing/contracts";
import { ActivityLogRegistry } from "../../common/activity-logs";
import { PermissionsService } from "../../common/base";
import {
  EntityService,
  type IBoundEntityService,
} from "../../common/database";
import { countWhere, type EntityQueryConfig } from "../../common/query";
import { dec, roundMoney } from "../inventory-movements";
import { CashAccountEntity } from "./entities/cash-account.entity";
import { runCashBook, type TCashLine } from "./lib/cash-book";

export const CASH_ACCOUNT_QUERY: EntityQueryConfig = {
  alias: "cashAccount",
  searchable: ["name", "bankName", "accountNo"],
  sortable: ["createdAt", "updatedAt", "name"],
  defaultSort: { field: "name", order: "ASC" },
  filters: filtersFromListSchema(cashAccountListQuerySchema),
};

const RECEIVED = `'${EClientReceiptStatus.POSTED}'`;
const PAID = `'${ESupplierPaymentStatus.POSTED}'`;
const num = (value: unknown): number => Number(value ?? 0) || 0;

/**
 * Cash and bank accounts: where the business keeps its money. A client
 * receipt goes into one, a supplier payment comes out of one. What an account
 * holds is never stored — its balance and its book are read from the posted
 * receipts and payments each time, so they cannot drift from them.
 */
@Injectable()
export class CashAccountsService implements OnModuleInit {
  private readonly logger = new Logger(CashAccountsService.name);
  private readonly entity: IBoundEntityService<CashAccountEntity>;

  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
  ) {
    this.entity = this.entityService.bind(CashAccountEntity, CASH_ACCOUNT_QUERY);
  }

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.CASH_ACCOUNTS);
    ActivityLogRegistry.register({
      module: "cash-accounts",
      endpoints: ["/api/cash-accounts"],
      methods: ["POST", "PATCH", "DELETE"],
    });
  }

  /** A page of accounts, each with what is in it now. */
  async list(
    query: TCashAccountListQuery,
  ): Promise<IPaginatedResponse<ICashAccount>> {
    const page = (await this.entity.list(query, {
      access: [],
    })) as IPaginatedResponse<ICashAccount>;
    const ids = page.data.map((row) => row.id);
    if (ids.length === 0) return page;

    const moved: {
      id: string;
      received: string;
      billingPayments: string;
      paid: string;
      refunded: string;
    }[] =
      await this.entity.getRepository().query(
        `SELECT a."id",
                COALESCE((SELECT SUM(r."amount") FROM "client_receipts" r
                  WHERE r."cashAccountId" = a."id" AND r."deletedAt" IS NULL
                    AND r."status" = ${RECEIVED}), 0) AS "received",
                COALESCE((SELECT SUM((h."metadata"->>'paymentAmount')::numeric)
                  FROM "billing_history" h
                  WHERE h."source" = 'pay'
                    AND h."metadata"->>'cashAccountId' = a."id"::text), 0) AS "billingPayments",
                COALESCE((SELECT SUM(p."amount") FROM "supplier_payments" p
                  WHERE p."cashAccountId" = a."id" AND p."deletedAt" IS NULL
                    AND p."status" = ${PAID}), 0) AS "paid",
                COALESCE((SELECT SUM(f."amount") FROM "client_receipt_refunds" f
                  WHERE f."cashAccountId" = a."id" AND f."deletedAt" IS NULL), 0)
                + COALESCE((SELECT SUM((h."metadata"->>'refundAmount')::numeric)
                  FROM "billing_history" h
                  WHERE h."source" = 'pay'
                    AND h."metadata"->>'cashAccountId' = a."id"::text), 0) AS "refunded"
         FROM "cash_accounts" a
         WHERE a."id" = ANY($1::uuid[])`,
        [ids],
      );
    const byId = new Map(moved.map((row) => [row.id, row]));
    return {
      ...page,
      data: page.data.map((row) => ({
        ...row,
        balance: roundMoney(
          dec(row.openingBalance)
            .plus(num(byId.get(row.id)?.received))
          .plus(num(byId.get(row.id)?.billingPayments))
          .minus(num(byId.get(row.id)?.paid))
          .minus(num(byId.get(row.id)?.refunded)),
        ).toNumber(),
      })),
    };
  }

  /** The list page's figures, over the accounts its filters match. */
  stats(query: TCashAccountListQuery) {
    return this.entity.stats(
      query,
      {
        cash: countWhere(`"cashAccount"."type" = 'CASH'`),
        bank: countWhere(`"cashAccount"."type" = 'BANK'`),
        active: countWhere(`"cashAccount"."isActive" = true`),
      },
      { access: [] },
    );
  }

  get(id: string): Promise<CashAccountEntity> {
    return this.entity.require(id, { access: [] });
  }

  /**
   * The account a receipt or payment names: it must be this business's, in
   * use, and in the document's own currency — money in one currency cannot be
   * put into an account kept in another.
   */
  async requireFor(id: string, currency: string): Promise<CashAccountEntity> {
    const account = await this.get(id);
    if (!account.isActive) {
      throw new BadRequestException(`Account "${account.name}" is not in use`);
    }
    if (account.currency !== currency) {
      throw new BadRequestException(
        `Account "${account.name}" is kept in ${account.currency} — it cannot take a ${currency} amount`,
      );
    }
    return account;
  }

  async create(
    input: TCreateCashAccountData,
  ): Promise<TCreateCashAccountResponse> {
    const row = await this.entity.create({
      name: input.name,
      type: input.type,
      currency: input.currency,
      bankName: input.bankName ?? null,
      accountNo: input.accountNo ?? null,
      openingBalance: roundMoney(input.openingBalance ?? 0).toNumber(),
      isActive: input.isActive ?? true,
    });
    this.logger.log(`Cash account created: ${row.id}`);
    return { message: "Account created successfully", id: row.id };
  }

  async update(
    id: string,
    input: TUpdateCashAccountData,
  ): Promise<IMessageResponse> {
    const existing = await this.get(id);
    // Its receipts and payments are in its currency: that cannot move under them.
    if (
      input.currency !== undefined &&
      input.currency !== existing.currency &&
      (await this.hasMovements(id))
    ) {
      throw new BadRequestException(
        "This account already has receipts or payments — its currency cannot be changed",
      );
    }
    await this.entity.update(
      id,
      {
        ...(input.name !== undefined && { name: input.name }),
        ...(input.type !== undefined && { type: input.type }),
        ...(input.currency !== undefined && { currency: input.currency }),
        ...(input.bankName !== undefined && { bankName: input.bankName ?? null }),
        ...(input.accountNo !== undefined && {
          accountNo: input.accountNo ?? null,
        }),
        ...(input.openingBalance !== undefined && {
          openingBalance: roundMoney(input.openingBalance).toNumber(),
        }),
        ...(input.isActive !== undefined && { isActive: input.isActive }),
      },
      undefined,
      { access: [] },
    );
    return { message: "Account updated successfully" };
  }

  /** Only an account nothing has moved through — one with a history is switched off instead. */
  async remove(id: string): Promise<IMessageResponse> {
    await this.get(id);
    if (await this.hasMovements(id)) {
      throw new BadRequestException(
        "This account has receipts or payments — mark it as not in use instead of deleting it",
      );
    }
    await this.entity.softDelete(id, undefined, { access: [] });
    return { message: "Account deleted successfully" };
  }

  /**
   * One account's book: an opening balance, then every posted receipt into it
   * and payment out of it in the range, with the balance after each.
   */
  async book(id: string, query: TCashBookQuery): Promise<ICashBook> {
    const account = await this.get(id);
    const from = query.from ? new Date(`${query.from}T00:00:00.000Z`) : null;
    const to = query.to ? new Date(`${query.to}T23:59:59.999Z`) : null;

    const lines: {
      date: Date;
      type: ICashBookEntry["type"];
      referenceId: string;
      documentNo: string;
      party: string | null;
      detail: string | null;
      moneyIn: string;
      moneyOut: string;
    }[] = await this.entity.getRepository().query(
      `SELECT * FROM (
         SELECT r."receiptDate" AS "date", 'receipt' AS "type",
                r."id" AS "referenceId", r."documentNo",
                c."companyName" AS "party",
                COALESCE(r."chequeNo", r."reference") AS "detail",
                r."amount" AS "moneyIn", 0 AS "moneyOut",
                r."createdAt" AS "createdAt"
         FROM "client_receipts" r
         LEFT JOIN "companies" c ON c."id" = r."companyId"
         WHERE r."cashAccountId" = $1 AND r."deletedAt" IS NULL
           AND r."status" = ${RECEIVED}
         UNION ALL
         SELECT h."occurredAt" AS "date", 'billing-payment' AS "type",
                h."id" AS "referenceId",
                COALESCE(b."invoiceRef", b."title") AS "documentNo",
                c."companyName" AS "party",
                COALESCE(h."metadata"->>'chequeNo',
                         h."metadata"->>'reference',
                         h."metadata"->>'method') AS "detail",
                (h."metadata"->>'paymentAmount')::numeric AS "moneyIn",
                0 AS "moneyOut",
                h."createdAt" AS "createdAt"
         FROM "billing_history" h
         JOIN "billings" b ON b."id" = h."billingId"
         LEFT JOIN "companies" c ON c."id" = b."companyId"
         WHERE h."source" = 'pay'
           AND h."metadata"->>'cashAccountId' = $1::text
           AND h."metadata" ? 'paymentAmount'
         UNION ALL
         SELECT p."paymentDate" AS "date", 'payment' AS "type",
                p."id" AS "referenceId", p."documentNo",
                s."name" AS "party",
                COALESCE(p."chequeNo", p."reference") AS "detail",
                0 AS "moneyIn", p."amount" AS "moneyOut",
                p."createdAt" AS "createdAt"
         FROM "supplier_payments" p
         LEFT JOIN "suppliers" s ON s."id" = p."supplierId"
         WHERE p."cashAccountId" = $1 AND p."deletedAt" IS NULL
           AND p."status" = ${PAID}
         UNION ALL
         -- A client's advance paid back to them.
         SELECT f."refundDate" AS "date", 'advance-refund' AS "type",
                f."id" AS "referenceId", f."documentNo",
                c."companyName" AS "party",
                COALESCE(f."chequeNo", f."reference", r."documentNo") AS "detail",
                0 AS "moneyIn", f."amount" AS "moneyOut",
                f."createdAt" AS "createdAt"
         FROM "client_receipt_refunds" f
         JOIN "client_receipts" r ON r."id" = f."clientReceiptId"
         LEFT JOIN "companies" c ON c."id" = r."companyId"
         WHERE f."cashAccountId" = $1 AND f."deletedAt" IS NULL
         UNION ALL
         -- A credit note's credit paid back to the client.
         SELECT h."occurredAt" AS "date", 'credit-refund' AS "type",
                h."id" AS "referenceId",
                COALESCE(b."invoiceRef", b."title") AS "documentNo",
                c."companyName" AS "party",
                COALESCE(h."metadata"->>'chequeNo',
                         h."metadata"->>'reference',
                         h."metadata"->>'method') AS "detail",
                0 AS "moneyIn",
                (h."metadata"->>'refundAmount')::numeric AS "moneyOut",
                h."createdAt" AS "createdAt"
         FROM "billing_history" h
         JOIN "billings" b ON b."id" = h."billingId"
         LEFT JOIN "companies" c ON c."id" = b."companyId"
         WHERE h."source" = 'pay'
           AND h."metadata"->>'cashAccountId' = $1::text
           AND h."metadata" ? 'refundAmount'
       ) lines
       WHERE ($2::timestamptz IS NULL OR "date" <= $2)
       ORDER BY "date" ASC, "createdAt" ASC`,
      [id, to],
    );

    return {
      account: { id: account.id, name: account.name, currency: account.currency },
      dateRange: { from: query.from ?? null, to: query.to ?? null },
      ...runCashBook(
        lines.map(
          (line): TCashLine => ({
            date: new Date(line.date),
            type: line.type,
            referenceId: line.referenceId,
            documentNo: line.documentNo,
            party: line.party,
            detail: line.detail,
            moneyIn: num(line.moneyIn),
            moneyOut: num(line.moneyOut),
          }),
        ),
        from,
        account.openingBalance,
      ),
    };
  }

  /** Whether any receipt or payment — posted or not — names the account. */
  private async hasMovements(id: string): Promise<boolean> {
    const [row]: { used: boolean }[] = await this.entity.getRepository().query(
      `SELECT EXISTS (SELECT 1 FROM "client_receipts" r
                WHERE r."cashAccountId" = $1 AND r."deletedAt" IS NULL)
           OR EXISTS (SELECT 1 FROM "billing_history" h
                WHERE h."source" = 'pay'
                  AND h."metadata"->>'cashAccountId' = $1::text)
           OR EXISTS (SELECT 1 FROM "supplier_payments" p
                WHERE p."cashAccountId" = $1 AND p."deletedAt" IS NULL)
           OR EXISTS (SELECT 1 FROM "client_receipt_refunds" f
                WHERE f."cashAccountId" = $1 AND f."deletedAt" IS NULL) AS "used"`,
      [id],
    );
    return Boolean(row?.used);
  }
}
