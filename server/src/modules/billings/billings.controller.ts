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
  EPermissionAction,
  EResource,
  billingCollectedQuerySchema,
  billingHistoryListQuerySchema,
  billingListQuerySchema,
  billingStatusChangeSchema,
  createBillingSchema,
  duplicateBillingSchema,
  payBillingSchema,
  sendBillingIntegrationSchema,
  updateBillingNotesSchema,
  updateBillingSchema,
  type IBilling,
  type IBillingIntegrationOption,
  type TSendBillingIntegrationData,
  type TSendBillingIntegrationResponse,
  type IBillingCollectedSummary,
  type IBillingHistory,
  type IBillingOutstandingSummary,
  type IInvoiceNumberPreview,
  type IMessageResponse,
  type IPaginatedResponse,
  type TBillingCollectedQuery,
  type TBillingHistoryListQuery,
  type TBillingListQuery,
  type TBillingStatusChangeData,
  type TCreateBillingData,
  type TCreateBillingResponse,
  type TDuplicateBillingData,
  type TPayBillingData,
  type TUpdateBillingData,
  type TUpdateBillingNotesData,
} from "@payback-billing/contracts";
import { RequirePermissions } from "../../common/auth";
import { RequestContext } from "../../common/context";
import { SkipEncryption } from "../../common/security";
import { ZodValidationPipe } from "../../common/validation";
import { BillingsService } from "./billings.service";
import { InvoiceService } from "./invoice.service";
import {
  BillingExportService,
  BillingHistoryService,
  BillingIntegrationSubmissionService,
} from "./services";

@ApiTags("Billings")
@ApiBearerAuth("access-token")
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

  /** Static paths must stay above `:id` — that param is UUID-parsed. */
  /** Tax authorities a new billing can be filed with (active plan ∩ enabled integrations). */
  @Get("integrations")
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionAction.READ,
  })
  listEnabledIntegrations(): Promise<IBillingIntegrationOption[]> {
    return this.submissions.listEnabled();
  }

  @Get("preview-invoice-number")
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

  @Get("collected/me")
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionAction.READ,
  })
  myCollected(
    @Query(new ZodValidationPipe(billingCollectedQuerySchema))
    query: TBillingCollectedQuery,
  ): Promise<IBillingCollectedSummary> {
    return this.history.getCollectedSummary(
      RequestContext.get("userId") ?? "",
      query,
    );
  }

  @Get("collected/user/:userId")
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionAction.READ,
  })
  userCollected(
    @Param("userId", ParseUUIDPipe) userId: string,
    @Query(new ZodValidationPipe(billingCollectedQuerySchema))
    query: TBillingCollectedQuery,
  ): Promise<IBillingCollectedSummary> {
    return this.history.getCollectedSummary(userId, query);
  }

  /** Receivable-aging report for one recipient, streamed as `.xlsx`. */
  @Get("user/:userId/export/receivable-aging")
  @SkipEncryption()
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
  async create(
    @Body(new ZodValidationPipe(createBillingSchema))
    body: TCreateBillingData,
  ): Promise<TCreateBillingResponse> {
    // Checked before anything is saved, so a bad choice is an error on the
    // form rather than a billing that silently never gets filed.
    if (body.sendToIntegration) {
      await this.submissions.assertEnabled(body.sendToIntegration);
    }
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

  @Patch(":id/pay")
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionAction.UPDATE,
  })
  pay(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(payBillingSchema))
    body: TPayBillingData,
  ): Promise<IMessageResponse> {
    return this.billings.pay(id, body);
  }

  @Patch(":id/cancel")
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionAction.UPDATE,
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
    action: EPermissionAction.UPDATE,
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
    action: EPermissionAction.UPDATE,
  })
  async sendEmail(
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<IMessageResponse> {
    // The invoice goes as an attachment — the recipient may have no portal
    // login, so a link to the app would not help them.
    const invoiceHtml = await this.invoices.render(id);
    return this.billings.sendEmailManually(id, invoiceHtml);
  }

  /** Tax authorities this billing may be sent to (active plan ∩ enabled integrations). */
  @Get(":id/integrations")
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionAction.READ,
  })
  listIntegrations(
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<IBillingIntegrationOption[]> {
    return this.submissions.listOptions(id);
  }

  @Post(":id/send-integration")
  @HttpCode(200)
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionAction.UPDATE,
  })
  sendIntegration(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(sendBillingIntegrationSchema))
    body: TSendBillingIntegrationData,
  ): Promise<TSendBillingIntegrationResponse> {
    return this.submissions.send(id, body.type);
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
  ): Promise<void> {
    const html = await this.invoices.render(id);
    res.type("html").send(html);
  }
}
