import "reflect-metadata";
import {
  EBillingStatus,
  EBillingType,
  EIntegrationSubmissionStatus,
  EIntegrationType,
  EPaymentStatus,
  ENegativeStockPolicy,
  billingDisplayStatus,
  describeBillingPayment,
  isOverdue,
  paymentStatusOf,
  resolveInventorySettings,
  type TCreateBillingData,
} from "@payback-billing/contracts";
import { BadRequestException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import { BillingsService } from "../billings.service";
import { billingPaymentSql } from "../lib/payment-sql";
import { BillingStockService } from "../services/billing-stock.service";

/** A BillingsService with only what the paths under test touch. */
function serviceWith(options: {
  submittedToTaxAuthority: boolean;
  paidAmount?: number;
}) {
  const service = Object.create(BillingsService.prototype) as BillingsService &
    Record<string, unknown>;
  service.entityService = {
    getRepository: () => ({
      find: async () =>
        options.submittedToTaxAuthority
          ? [
              {
                billingId: "b1",
                status: EIntegrationSubmissionStatus.SUBMITTED,
                type: EIntegrationType.PRA,
              },
            ]
          : [],
    }),
  };
  const existing = {
    id: "b1",
    status: EBillingStatus.PENDING,
    amount: 100,
    paidAmount: options.paidAmount ?? 0,
    dueDate: new Date(),
    type: EBillingType.SALE_INVOICE,
    company: null,
  };
  service.entity = {
    require: async () => existing,
    update: vi.fn(async () => existing),
    softDelete: vi.fn(async () => undefined),
  };
  Object.assign(service, {
    lineItemEntity: { list: async () => ({ data: [] }) },
  });
  service.history = { append: vi.fn(async () => undefined) };
  service.stock = { returnStock: vi.fn(async () => undefined) };
  service.emitLifecycle = vi.fn(async () => undefined);
  service.get = vi.fn(async () => null);
  service.assertNotSettledElsewhere = vi.fn(async () => undefined);
  service.releaseCredit = vi.fn(async () => undefined);
  return service;
}

describe("an invoice submitted to a tax authority", () => {
  it("allows general information edits", async () => {
    const service = serviceWith({ submittedToTaxAuthority: true });
    await service.update("b1", { title: "New" });
    expect(service.entity.update).toHaveBeenCalled();
  });

  it("rejects tax edits", async () => {
    const service = serviceWith({ submittedToTaxAuthority: true });
    await expect(service.update("b1", { taxRate: 10 })).rejects.toThrow(
      /submitted to the tax authorities.*Only general information/,
    );
    expect(service.entity.update).not.toHaveBeenCalled();
  });

  it("cannot be deleted", async () => {
    const service = serviceWith({ submittedToTaxAuthority: true });
    await expect(service.remove("b1")).rejects.toThrow(BadRequestException);
    expect(service.entity.softDelete).not.toHaveBeenCalled();
  });

  it("cannot be cancelled or refunded", async () => {
    const service = serviceWith({ submittedToTaxAuthority: true });
    await expect(service.cancel("b1")).rejects.toThrow(/cannot be cancelled/);
    await expect(service.refund("b1")).rejects.toThrow(/cannot be refunded/);
    expect(service.entity.update).not.toHaveBeenCalled();
  });

  it("allows tax edits before submission", async () => {
    const service = serviceWith({ submittedToTaxAuthority: false });
    await service.update("b1", { taxRate: 10 });
    expect(service.entity.update).toHaveBeenCalled();
  });
});

describe("line-item edits on invoices with payments", () => {
  const assertAmountCoversPaid = (
    paidAmount: number,
    newGrandTotal: number,
  ) =>
    (
      BillingsService.prototype as unknown as {
        assertAmountCoversPaid(paidAmount: number, grandTotal: number): void;
      }
    ).assertAmountCoversPaid(paidAmount, newGrandTotal);

  it.each([["partially paid", 40], ["paid", 100]])(
    "allows a new total equal to the amount already paid on a %s invoice",
    (_status, paidAmount) => {
      expect(() => assertAmountCoversPaid(paidAmount, paidAmount)).not.toThrow();
    },
  );

  it("allows a new total above the amount already paid", () => {
    expect(() => assertAmountCoversPaid(40, 40.01)).not.toThrow();
  });

  it("rejects a new total below the amount already paid", () => {
    expect(() => assertAmountCoversPaid(40, 39.99)).toThrow(
      /cannot be less than the amount already paid/,
    );
  });

  it("rejects line-item edits that reduce a partially paid invoice below its paid amount", async () => {
    const service = serviceWith({
      submittedToTaxAuthority: false,
      paidAmount: 40,
    });
    const privateMethods = service as unknown as {
      resolveAmount: () => number;
      assertTaxableLinesFilable: () => Promise<void>;
    };
    privateMethods.resolveAmount = () => 39.99;
    privateMethods.assertTaxableLinesFilable = async () => undefined;

    await expect(
      service.updateLineItems("b1", {
        lineItems: [{ description: "Item", unitPrice: 1 }],
      }),
    ).rejects.toThrow(/cannot be less than the amount already paid/);
  });
});

describe("a credit note for value alone", () => {
  const creditNote = (patch: Partial<TCreateBillingData>) =>
    ({
      type: EBillingType.CREDIT_NOTE,
      sourceBillingId: "inv-1",
      returnsGoods: false,
      lineItems: [{ description: "Price correction", unitPrice: 50 }],
      ...patch,
    }) as TCreateBillingData;
  const check = (input: TCreateBillingData) =>
    (
      BillingsService.prototype as unknown as {
        assertValueOnlyCreditNote(input: TCreateBillingData): void;
      }
    ).assertValueOnlyCreditNote(input);

  it("is allowed against an invoice, with no goods named", () => {
    expect(() => check(creditNote({}))).not.toThrow();
  });

  it("must be raised against an invoice", () => {
    expect(() => check(creditNote({ sourceBillingId: null }))).toThrow(
      /against an invoice/,
    );
  });

  it("must be a credit note", () => {
    expect(() =>
      check(creditNote({ type: EBillingType.SALE_INVOICE })),
    ).toThrow(/credit note/);
  });

  it("cannot also name invoice lines it returns", () => {
    expect(() =>
      check(
        creditNote({
          lineItems: [
            { description: "x", unitPrice: 1, sourceLineItemId: "line-1" },
          ],
        }),
      ),
    ).toThrow(/returns no goods/);
  });

  it("is not checked when goods do come back", () => {
    expect(() => check(creditNote({ returnsGoods: undefined }))).not.toThrow();
  });

  it("moves no stock", () => {
    const stock = Object.create(BillingStockService.prototype);
    const prepared = stock.none();
    expect(prepared.direction).toBeNull();
    expect(prepared.lines).toEqual([]);
  });
});

describe("payment status is worked out, never stored", () => {
  const today = new Date("2026-06-15T12:00:00");
  const yesterday = new Date("2026-06-14T12:00:00");
  const tomorrow = new Date("2026-06-16T12:00:00");

  it("is unpaid, partial or paid from what has been settled", () => {
    expect(paymentStatusOf(1000, 0)).toBe(EPaymentStatus.UNPAID);
    expect(paymentStatusOf(1000, null)).toBe(EPaymentStatus.UNPAID);
    expect(paymentStatusOf(1000, 400)).toBe(EPaymentStatus.PARTIAL);
    expect(paymentStatusOf(1000, 1000)).toBe(EPaymentStatus.PAID);
    expect(paymentStatusOf("1000.00", "1000")).toBe(EPaymentStatus.PAID);
  });

  it("is overdue only while money is owed past the due date", () => {
    const owing = { amount: 1000, settled: 400 };
    expect(isOverdue({ ...owing, dueDate: yesterday }, today)).toBe(true);
    expect(isOverdue({ ...owing, dueDate: tomorrow }, today)).toBe(false);
    expect(
      isOverdue({ amount: 1000, settled: 1000, dueDate: yesterday }, today),
    ).toBe(false);
    expect(
      isOverdue({ ...owing, dueDate: yesterday, stands: false }, today),
    ).toBe(false);
  });

  it("shows a status that follows the money, whatever the stored one says", () => {
    const base = { amount: 1000, dueDate: tomorrow };
    // A stored PAID with nothing settled is not paid.
    expect(
      billingDisplayStatus(
        { ...base, status: EBillingStatus.PAID, paidAmount: 0 },
        today,
      ),
    ).toBe(EBillingStatus.PENDING);
    expect(
      billingDisplayStatus(
        { ...base, status: EBillingStatus.PENDING, paidAmount: 400 },
        today,
      ),
    ).toBe(EBillingStatus.PARTIALLY_PAID);
    expect(
      billingDisplayStatus(
        { ...base, status: EBillingStatus.PENDING, paidAmount: 1000 },
        today,
      ),
    ).toBe(EBillingStatus.PAID);
    expect(
      billingDisplayStatus(
        {
          ...base,
          dueDate: yesterday,
          status: EBillingStatus.PENDING,
          paidAmount: 0,
        },
        today,
      ),
    ).toBe(EBillingStatus.OVERDUE);
  });

  it("keeps a document that no longer stands as it is", () => {
    expect(
      billingDisplayStatus(
        {
          status: EBillingStatus.CANCELLED,
          amount: 1000,
          paidAmount: 1000,
          dueDate: yesterday,
        },
        today,
      ),
    ).toBe(EBillingStatus.CANCELLED);
  });

  it("is the same rule in SQL", () => {
    const sql = billingPaymentSql("b");
    expect(sql.paid).toContain(`COALESCE(b."paidAmount", 0)`);
    expect(sql.paid).toContain(`>= b."amount"`);
    expect(sql.overdue).toContain(`b."dueDate" < CURRENT_DATE`);
    expect(sql.stands).toContain("'CANCELLED'");
    // A credit note is owed to the client — never counted as owing.
    expect(sql.owing).toContain(`NOT b."type" = 'Credit Note'`);
  });

  it("treats a credit note as the client's credit, never as owed", () => {
    const note = {
      status: EBillingStatus.PENDING,
      type: EBillingType.CREDIT_NOTE,
      amount: 3000,
      paidAmount: 0,
      dueDate: "2020-01-01",
    };
    expect(describeBillingPayment(note)).toMatchObject({
      paymentStatus: EPaymentStatus.UNPAID,
      outstandingAmount: 0,
      isOverdue: false,
    });
    expect(billingDisplayStatus(note)).toBe(EBillingStatus.PENDING);
    expect(
      billingDisplayStatus({ ...note, creditAppliedAmount: 3000 }),
    ).toBe(EBillingStatus.PAID);
    expect(
      billingDisplayStatus({ ...note, creditAppliedAmount: 1000, paidAmount: 500 }),
    ).toBe(EBillingStatus.PARTIALLY_PAID);
  });

  it("is not written when a payment is added", async () => {
    const update = vi.fn(async () => undefined);
    const manager = { getRepository: () => ({ update }) };
    const service = Object.create(BillingsService.prototype) as BillingsService;
    const billing = { id: "b1", amount: 1000, paidAmount: 0, status: "PENDING" };
    await service.addPaid(manager as never, billing as never, 1000);
    expect(update).toHaveBeenCalledWith("b1", { paidAmount: 1000 });
    expect(billing.status).toBe("PENDING");
  });
});

describe("selling more than is in stock", () => {
  it("is blocked unless a business has chosen otherwise", () => {
    expect(resolveInventorySettings(null).negativeStockPolicy).toBe(
      ENegativeStockPolicy.BLOCK,
    );
    expect(resolveInventorySettings({}).negativeStockPolicy).toBe(
      ENegativeStockPolicy.BLOCK,
    );
    expect(
      resolveInventorySettings({ negativeStockPolicy: "warn" })
        .negativeStockPolicy,
    ).toBe(ENegativeStockPolicy.WARN);
  });
});
