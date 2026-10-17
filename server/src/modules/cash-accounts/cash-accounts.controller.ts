import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import {
  EUserLevels,
  EPermissionAction,
  EResource,
  cashAccountListQuerySchema,
  cashBookQuerySchema,
  createCashAccountSchema,
  updateCashAccountSchema,
  type ICashAccount,
  type ICashBook,
  type IListStats,
  type IMessageResponse,
  type IPaginatedResponse,
  type TCashAccountListQuery,
  type TCashBookQuery,
  type TCreateCashAccountData,
  type TCreateCashAccountResponse,
  type TUpdateCashAccountData,
} from "@payback-billing/contracts";
import { RequirePermissions , RequireUserLevels } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { CashAccountsService } from "./cash-accounts.service";

const READ = {
  resource: EResource.CASH_ACCOUNTS,
  action: EPermissionAction.READ,
};

@ApiTags("Cash and bank accounts")
@ApiBearerAuth("access-token")
// Inside the business only — a business owner or client never reaches it.
@RequireUserLevels(EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN, EUserLevels.STAFF)
@Controller("cash-accounts")
export class CashAccountsController {
  constructor(private readonly accounts: CashAccountsService) {}

  @Get()
  @RequirePermissions(READ)
  list(
    @Query(new ZodValidationPipe(cashAccountListQuerySchema))
    query: TCashAccountListQuery,
  ): Promise<IPaginatedResponse<ICashAccount>> {
    return this.accounts.list(query);
  }

  @Get("stats")
  @RequirePermissions(READ)
  stats(
    @Query(new ZodValidationPipe(cashAccountListQuerySchema))
    query: TCashAccountListQuery,
  ): Promise<IListStats> {
    return this.accounts.stats(query);
  }

  /** One account's book with a running balance. */
  @Get(":id/book")
  @RequirePermissions(READ)
  book(
    @Param("id", ParseUUIDPipe) id: string,
    @Query(new ZodValidationPipe(cashBookQuerySchema)) query: TCashBookQuery,
  ): Promise<ICashBook> {
    return this.accounts.book(id, query);
  }

  @Post()
  @RequirePermissions({
    resource: EResource.CASH_ACCOUNTS,
    action: EPermissionAction.CREATE,
  })
  create(
    @Body(new ZodValidationPipe(createCashAccountSchema))
    body: TCreateCashAccountData,
  ): Promise<TCreateCashAccountResponse> {
    return this.accounts.create(body);
  }

  @Patch(":id")
  @RequirePermissions({
    resource: EResource.CASH_ACCOUNTS,
    action: EPermissionAction.UPDATE,
  })
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateCashAccountSchema))
    body: TUpdateCashAccountData,
  ): Promise<IMessageResponse> {
    return this.accounts.update(id, body);
  }

  @Delete(":id")
  @HttpCode(200)
  @RequirePermissions({
    resource: EResource.CASH_ACCOUNTS,
    action: EPermissionAction.DELETE,
  })
  remove(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.accounts.remove(id);
  }
}
