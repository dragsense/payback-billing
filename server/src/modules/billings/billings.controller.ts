import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import type { Response } from "express";
import {
  EUserLevels,
  EIntegrationEnvironment,
  EIntegrationType,
  EPermissionAction,
  EPermissionExtraAction,
  EResource,
  applyBillingCreditSchema,
  billingHistoryListQuerySchema,
  billingListQuerySchema,
  billingStatusChangeSchema,
  createBillingSchema,
  duplicateBillingSchema,
  sendBillingEmailSchema,
  outstandingBillingsQuerySchema,
  outstandingBillingsPageQuerySchema,
  sendBillingIntegrationSchema,
  updateBillingDocumentsSchema,
  updateBillingNotesSchema,
  updateBillingSchema,
  updateBillingLineItemsSchema,
  type IBilling,
  type IBillingIntegrationOption,
  type IBillingReturnableLine,
  type IOutstandingBilling,
  type TApplyBillingCreditData,
  refundClientReceiptSchema,
  type TRefundClientReceiptData,
  type TOutstandingBillingsQuery,
  type TOutstandingBillingsPageQuery,
  type TSendBillingIntegrationData,
  type TSendBillingIntegrationResponse,
  type IBillingHistory,
  type IBillingOutstandingSummary,
  type IInvoiceNumberPreview,
  type IMessageResponse,
  type IListStats,
  type IPaginatedResponse,
  type TBillingHistoryListQuery,
  type TBillingListQuery,
  type TBillingStatusChangeData,
  type TCreateBillingData,
  type TCreateBillingResponse,
  type TDuplicateBillingData,
  type TSendBillingEmailData,
  type TUpdateBillingData,
  type TUpdateBillingDocumentsData,
  type TUpdateBillingLineItemsData,
  type TUpdateBillingNotesData,
} from "@payback-billing/contracts";
import {
  AllowApiKey,
  MaxUserLevel,
  RequirePermissions,
  RequireUserLevels,
} from "../../common/auth";
import { RequestContext } from "../../common/context";
import { sendPrintHtml, SkipEncryption } from "../../common/security";
import { ZodValidationPipe } from "../../common/validation";
import { BillingsService } from "./billings.service";
import { InvoiceService, withInvoiceToolbar } from "./invoice.service";
import {
  BillingExportService,
  BillingHistoryService,
  BillingIntegrationSubmissionService,
} from "./services";

@ApiTags("Billings")
@ApiBearerAuth("access-token")
@AllowApiKey()
@Controller("billings")
export class BillingsController {
  constructor(
    private readonly billings: BillingsService,
    private readonly invoices: InvoiceService,
    private readonly history: BillingHistoryService,
    private readonly exports: BillingExportService,
    private readonly submissions: BillingIntegrationSubmissionService,
  ) {}

  @Get()
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionAction.READ,
  })
  list(
    @Query(new ZodValidationPipe(billingListQuerySchema))
    query: TBillingListQuery,
  ): Promise<IPaginatedResponse<IBilling>> {
    // Rows carry computed totals so the table can show total and due amounts.
    return this.billings.listWithTotals(query);
  }

  @Get("stats")
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionAction.READ,
  })
  stats(
    @Query(new ZodValidationPipe(billingListQuerySchema))
    query: TBillingListQuery,
  ): Promise<IListStats> {
    return this.billings.stats(query);
  }

  /** Static paths must stay above `:id` — that param is UUID-parsed. */
  /** Tax authorities a new billing can be filed with. */
  @Get("integrations")
  @RequireUserLevels(EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN, EUserLevels.STAFF)
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionAction.READ,
  })
  listEnabledIntegrations(): Promise<IBillingIntegrationOption[]> {
    return this.billings.listEnabledIntegrations();
  }

  @Get("preview-invoice-number")
  @RequireUserLevels(EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN, EUserLevels.STAFF)
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionAction.READ,
  })
  previewInvoiceNumber(): Promise<IInvoiceNumberPreview> {
    return this.billings.previewInvoiceNumber();
  }

  @Get("me/outstanding")
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionAction.READ,
  })
  myOutstanding(): Promise<IBillingOutstandingSummary> {
    return this.billings.getOutstandingSummary(
      RequestContext.get("userId") ?? "",
    );
  }

  @Get("user/:userId/outstanding")
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionAction.READ,
  })
  userOutstanding(
    @Param("userId", ParseUUIDPipe) userId: string,
  ): Promise<IBillingOutstandingSummary> {
    return this.billings.getOutstandingSummary(userId);
  }

  /** Receivable-aging report for one recipient, streamed as `.xlsx`. */
  @Get("user/:userId/export/receivable-aging")
  @SkipEncryption()
  // Any recipient's sheet, by user id — never a client's to pull.
  @MaxUserLevel(EUserLevels.STAFF)
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionAction.READ,
  })
  async exportReceivableAging(
    @Param("userId", ParseUUIDPipe) userId: string,
    @Res() res: Response,
  ): Promise<void> {
    const rows = await this.billings.getReceivableAging(userId);
    const workbook = await this.exports.exportReceivableAging(rows);

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="receivable_aging_${Date.now()}.xlsx"`,
    );
    await workbook.xlsx.write(res);
    res.end();
  }

  /** A client's invoices that are not fully paid — what a receipt or a credit settles. */
  @Get("outstanding")
  @RequireUserLevels(EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN, EUserLevels.STAFF)
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionAction.READ,
  })
  outstanding(
    @Query(new ZodValidationPipe(outstandingBillingsQuerySchema))
    query: TOutstandingBillingsQuery,
  ): Promise<IOutstandingBilling[]> {
    return this.billings.outstanding(query.companyId, query.currency);
  }

  /** The same, ten at a time, with a search box — for picking among many. */
  @Get("outstanding/page")
  @RequireUserLevels(EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN, EUserLevels.STAFF)
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionAction.READ,
  })
  outstandingPage(
    @Query(new ZodValidationPipe(outstandingBillingsPageQuerySchema))
    query: TOutstandingBillingsPageQuery,
  ): Promise<IPaginatedResponse<IOutstandingBilling>> {
    return this.billings.outstandingPage(query);
  }

  /** An invoice's lines as a credit note may return them. */
  @Get(":id/returnable")
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionAction.READ,
  })
  returnable(
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<IBillingReturnableLine[]> {
    return this.billings.returnableLines(id);
  }

  /** Setting a credit note's credit against an invoice settles it — the same grant as paying. */
  @Patch(":id/apply-credit")
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionExtraAction.PAY,
  })
  applyCredit(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(applyBillingCreditSchema))
    body: TApplyBillingCreditData,
  ): Promise<IMessageResponse> {
    return this.billings.applyCredit(id, body);
  }

  /** Paying a credit note's credit back to the client in cash — the refund grant. */
  @Post(":id/refund-credit")
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionExtraAction.REFUND,
  })
  refundCredit(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(refundClientReceiptSchema))
    body: TRefundClientReceiptData,
  ): Promise<IMessageResponse> {
    return this.billings.refundCredit(id, body);
  }

  @Get(":id")
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionAction.READ,
  })
  async get(@Param("id", ParseUUIDPipe) id: string) {
    const row = await this.billings.getWithDetails(id);
    if (!row) throw new NotFoundException("Billing not found");
    return row;
  }

  @Post()
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionAction.CREATE,
  })
  create(
    @Body(new ZodValidationPipe(createBillingSchema))
    body: TCreateBillingData,
  ): Promise<TCreateBillingResponse> {
    return this.billings.create(body);
  }

  @Patch(":id")
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionAction.UPDATE,
  })
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateBillingSchema))
    body: TUpdateBillingData,
  ): Promise<IMessageResponse> {
    return this.billings.update(id, body);
  }

  @Patch(":id/notes")
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionAction.UPDATE,
  })
  updateNotes(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateBillingNotesSchema))
    body: TUpdateBillingNotesData,
  ): Promise<IMessageResponse> {
    return this.billings.updateNotes(id, body.notes);
  }

  @Patch(":id/documents")
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionAction.UPDATE,
  })
  updateDocuments(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateBillingDocumentsSchema))
    body: TUpdateBillingDocumentsData,
  ): Promise<IMessageResponse> {
    return this.billings.updateDocuments(id, body);
  }

  @Patch(":id/line-items")
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionAction.UPDATE,
  })
  updateLineItems(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateBillingLineItemsSchema))
    body: TUpdateBillingLineItemsData,
  ): Promise<IMessageResponse> {
    return this.billings.updateLineItems(id, body);
  }

  @Patch(":id/cancel")
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionExtraAction.CANCEL,
  })
  cancel(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(billingStatusChangeSchema))
    body: TBillingStatusChangeData,
  ): Promise<IMessageResponse> {
    return this.billings.cancel(id, body);
  }

  @Patch(":id/refund")
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionExtraAction.REFUND,
  })
  refund(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(billingStatusChangeSchema))
    body: TBillingStatusChangeData,
  ): Promise<IMessageResponse> {
    return this.billings.refund(id, body);
  }

  @Patch(":id/fail")
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionAction.UPDATE,
  })
  markFailed(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(billingStatusChangeSchema))
    body: TBillingStatusChangeData,
  ): Promise<IMessageResponse> {
    return this.billings.markFailed(id, body);
  }

  @Patch(":id/restore")
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionAction.UPDATE,
  })
  restore(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.billings.restore(id);
  }

  @Post(":id/duplicate")
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionAction.CREATE,
  })
  duplicate(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(duplicateBillingSchema))
    body: TDuplicateBillingData,
  ): Promise<TCreateBillingResponse> {
    return this.billings.duplicate(id, body);
  }

  @Post(":id/send-email")
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionExtraAction.SEND_EMAIL,
  })
  async sendEmail(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(sendBillingEmailSchema))
    body: TSendBillingEmailData,
  ): Promise<IMessageResponse> {
    // The invoice goes as an attachment — the recipient may have no portal
    // login, so a link to the app would not help them.
    const invoiceHtml = await this.invoices.render(id);
    return this.billings.sendEmailManually(id, body, invoiceHtml);
  }

  /** Tax authorities this billing may be sent to. */
  @Get(":id/integrations")
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionAction.READ,
  })
  listIntegrations(
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<IBillingIntegrationOption[]> {
    return this.billings.listIntegrationOptions(id);
  }

  @Post(":id/send-integration")
  @HttpCode(200)
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionExtraAction.SEND_TAX_AUTHORITY,
  })
  sendIntegration(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(sendBillingIntegrationSchema))
    body: TSendBillingIntegrationData,
  ): Promise<TSendBillingIntegrationResponse> {
    return this.submissions.send(
      id,
      body.type,
      body.environment,
      body.action,
      body.conversionRate,
    );
  }

  @Delete(":id")
  @HttpCode(200)
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionAction.DELETE,
  })
  remove(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.billings.remove(id);
  }

  @Get(":id/history")
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionAction.READ,
  })
  getHistory(
    @Param("id", ParseUUIDPipe) id: string,
    @Query(new ZodValidationPipe(billingHistoryListQuerySchema))
    query: TBillingHistoryListQuery,
  ): Promise<IPaginatedResponse<IBillingHistory>> {
    return this.history.list({
      page: query.page,
      limit: query.limit,
      billingId: id,
    });
  }

  /**
   * Raw `text/html` invoice — print-to-PDF from the browser. Uses `@Res()`
   * directly so the global `BrowserHtmlInterceptor` (which wraps GET+HTML
   * responses in its own debug shell) never touches this body.
   */
  @Get(":id/invoice")
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionAction.READ,
  })
  async invoice(
    @Param("id", ParseUUIDPipe) id: string,
    @Res() res: Response,
    /** `?type=FBR` — the copy filed with that tax authority. */
    @Query("type") type?: string,
    /** `?environment=SANDBOX` — that copy with the sandbox account's numbers. */
    @Query("environment") environment?: string,
  ): Promise<void> {
    const integrationType = Object.values(EIntegrationType).find(
      (value) => value === String(type ?? "").toUpperCase(),
    );
    const html = await this.invoices.render(id, {
      integrationType,
      environment: Object.values(EIntegrationEnvironment).find(
        (value) => value === String(environment ?? "").toUpperCase(),
      ),
    });
    // Opened in a browser tab — give it the zoom and print bar.
    sendPrintHtml(res, withInvoiceToolbar(html));
  }
}
