import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import type { Response } from "express";
import {
  EPermissionAction,
  EResource,
  billingListQuerySchema,
  createBillingSchema,
  type IPaginatedResponse,
  type TBillingListQuery,
  type TCreateBillingData,
  type TCreateBillingResponse,
} from "@payback-billing/contracts";
import { RequirePermissions } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { BillingEntity } from "./entities";
import { BillingsService } from "./billings.service";
import { InvoiceService } from "./invoice.service";

@ApiTags("Billings")
@ApiBearerAuth("access-token")
@Controller("billings")
export class BillingsController {
  constructor(
    private readonly billings: BillingsService,
    private readonly invoices: InvoiceService,
  ) {}

  @Get()
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionAction.READ,
  })
  list(
    @Query(new ZodValidationPipe(billingListQuerySchema))
    query: TBillingListQuery,
  ): Promise<IPaginatedResponse<BillingEntity>> {
    return this.billings.list(query);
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
