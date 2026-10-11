import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from "@nestjs/common";
import {
  EPermissionExtraAction,
  EResource,
  EStaffPayType,
  ESubscriptionBillingCurrency,
  EUserLevels,
  filtersFromListSchema,
  staffListQuerySchema,
  type IBusinessDashboardStats,
  type IMessageResponse,
  type IPaginatedResponse,
  type TCreateStaffData,
  type ICreateStaffResponse,
  type TStaffListQuery,
  type TUpdateStaffData,
  type TQuery,
  type IStaff,
  type IStaffPayment,
  type IStaffSlip,
  type TCreateStaffPaymentData,
  type TStaffSlipQuery,
  type TUpdateStaffPaymentData,
} from "@payback-billing/contracts";
import { ActivityLogRegistry } from "../../common/activity-logs";
import { IsNull } from "typeorm";
import {
  BaseSettingsService,
  PermissionsService,
  UserEntity,
} from "../../common/base";
import { RequestContext } from "../../common/context";
import { permissionNamesAllow } from "../../common/roles";
import {
  EntityService,
  type IBoundEntityService,
} from "../../common/database";
import { countWhere, type EntityQueryConfig } from "../../common/query";
import { UsersService } from "../users/users.service";
import { StaffEntity, StaffPaymentEntity } from "./entities";

type TGrantor = { id: string; level: EUserLevels };

export const STAFF_QUERY: EntityQueryConfig = {
  alias: "staff",
  restrictedFields: ["user.password"],
  searchable: [
    "user.email",
    "user.fullName",
    "user.firstName",
    "user.lastName",
    "specialization",
  ],
  sortable: ["createdAt", "updatedAt"],
  defaultSort: { field: "createdAt", order: "DESC" },
  filters: filtersFromListSchema(staffListQuerySchema),
};

export const STAFF_PAYMENT_QUERY: EntityQueryConfig = {
  alias: "payment",
  sortable: ["paymentDate", "createdAt"],
  defaultSort: { field: "paymentDate", order: "DESC" },
};

/** Lifetime figures for one staff member. `total` is hourly / on-demand only. */
type StaffTotals = {
  paid: number;
  total: number | null;
  remaining: number | null;
};

const NO_TOTALS: StaffTotals = { paid: 0, total: null, remaining: null };

/** Anything not explicitly hourly or on-demand is a fixed salary. */
function payTypeOf(row: StaffEntity): EStaffPayType {
  return row.payType === EStaffPayType.ON_DEMAND ||
    row.payType === EStaffPayType.HOURLY
    ? row.payType
    : EStaffPayType.FIXED;
}

/**
 * The pay type a payment was made under. Payments older than the column carry
 * none, so theirs is read off what they recorded.
 */
function paymentTypeOf(row: StaffPaymentEntity): EStaffPayType {
  if (row.payType) return row.payType;
  if (row.hours != null) return EStaffPayType.HOURLY;
  return row.totalAmount != null
    ? EStaffPayType.ON_DEMAND
    : EStaffPayType.FIXED;
}

function money(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Last calendar day of a `YYYY-MM` month, as `YYYY-MM-DD`. */
function monthEnd(month: string): string {
  const [year, index] = month.split("-").map(Number);
  // Day 0 of the next month is the last day of this one.
  return new Date(Date.UTC(year, index, 0)).toISOString().slice(0, 10);
}

/** A currency, and what to put before an amount in it. */
type StaffCurrency = { currency: string; currencySymbol: string };

/** Used when the business has set no currency of its own. */
const DEFAULT_CURRENCY: StaffCurrency = {
  currency: ESubscriptionBillingCurrency.USD,
  currencySymbol: "$",
};

/** The currency one member is paid in: their own, or the business's default. */
function currencyOf(row: StaffEntity, business: StaffCurrency): StaffCurrency {
  if (!row.currency || row.currency === business.currency) return business;
  // Settings keep a symbol for the default currency only, so any other one
  // shows by its code.
  return { currency: row.currency, currencySymbol: `${row.currency} ` };
}

/** The staff row for a caller who may not see pay — every pay field left off. */
function withoutPay(row: StaffEntity): IStaff {
  const {
    payType: _payType,
    salary: _salary,
    currency: _currency,
    ...rest
  } = row;
  return rest as unknown as IStaff;
}

/** The staff row with its pay figures — what list and detail both return. */
function withPay(
  row: StaffEntity,
  business: StaffCurrency,
  totals: StaffTotals = NO_TOTALS,
): IStaff {
  // A fixed salary has no lifetime total, even if older payments still carry
  // one from a spell on demand — their totals come from the salary instead.
  const lifetime =
    payTypeOf(row) === EStaffPayType.FIXED ? NO_TOTALS : totals;
  return {
    ...row,
    payType: payTypeOf(row),
    salary: Number(row.salary ?? 0),
    ...currencyOf(row, business),
    totalPaid: totals.paid,
    totalAmount: lifetime.total,
    totalRemaining: lifetime.remaining,
  } as unknown as IStaff;
}

/** A payment keeps the type it was made under — a fixed one reports no total. */
function toPaymentPayload(row: StaffPaymentEntity): IStaffPayment {
  const payType = paymentTypeOf(row);
  return {
    id: row.id,
    paymentDate: String(row.paymentDate).slice(0, 10),
    payType,
    hours: row.hours == null ? null : Number(row.hours),
    totalAmount:
      payType !== EStaffPayType.FIXED && row.totalAmount !== null
        ? Number(row.totalAmount)
        : null,
    amount: Number(row.amount),
    notes: row.notes ?? null,
  };
}

@Injectable()
export class StaffService implements OnModuleInit {
  private readonly logger = new Logger(StaffService.name);
  private readonly entity: IBoundEntityService<StaffEntity>;
  private readonly payments: IBoundEntityService<StaffPaymentEntity>;

  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
    private readonly users: UsersService,
    private readonly settings: BaseSettingsService,
  ) {
    this.entity = this.entityService.bind(StaffEntity, STAFF_QUERY);
    this.payments = this.entityService.bind(
      StaffPaymentEntity,
      STAFF_PAYMENT_QUERY,
    );
  }

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.STAFF, {
      // Seeing what a staff member is paid, and recording a payment, are
      // each their own grant — apart from reading or editing the record.
      extraActions: [
        EPermissionExtraAction.VIEW_PAY,
        EPermissionExtraAction.PAY,
      ],
    });
    ActivityLogRegistry.register({
      module: "staff",
      endpoints: ["/api/staff"],
      methods: ["POST", "PATCH", "DELETE"],
    });
  }

  async list(query: TStaffListQuery): Promise<IPaginatedResponse<IStaff>> {
    const page = await this.entity.list(
      { ...query, _relations: query._relations ?? ["user"] },
      { access: [] },
    );
    if (!(await this.canViewPay())) {
      return { ...page, data: page.data.map(withoutPay) };
    }
    const [totals, symbol] = await Promise.all([
      this.totalsByStaff(page.data.map((row) => row.id)),
      this.businessCurrency(),
    ]);
    return {
      ...page,
      data: page.data.map((row) => withPay(row, symbol, totals.get(row.id))),
    };
  }

  /**
   * May the caller see pay? `staff:view_pay`, or `staff:pay` — whoever
   * records payments has to see what they are recording against.
   */
  private async canViewPay(): Promise<boolean> {
    const id = RequestContext.get("userId");
    const level = RequestContext.get("userLevel");
    if (!id || level === undefined) return false;
    const names = await this.permissions.resolveForUser({ id, level });
    return (
      permissionNamesAllow(
        names,
        EResource.STAFF,
        EPermissionExtraAction.VIEW_PAY,
      ) ||
      permissionNamesAllow(names, EResource.STAFF, EPermissionExtraAction.PAY)
    );
  }

  /**
   * The default currency in the business admin's settings — what a staff
   * member is paid in until they are given a currency of their own.
   */
  private async businessCurrency(): Promise<StaffCurrency> {
    const tenantId = RequestContext.get("tenantId");
    if (!tenantId) return DEFAULT_CURRENCY;
    const admin = await this.entityService.getRepository(UserEntity).findOne({
      where: { tenantId, level: EUserLevels.ADMIN, deletedAt: IsNull() },
      order: { createdAt: "ASC" },
    });
    if (!admin) return DEFAULT_CURRENCY;
    const currency = await this.settings.getSettings(admin.id, "currency");
    const code = currency.defaultCurrency;
    const symbol = currency.currencySymbol;
    return {
      currency:
        typeof code === "string" && code ? code : DEFAULT_CURRENCY.currency,
      currencySymbol:
        typeof symbol === "string" && symbol.trim()
          ? symbol.trim()
          : DEFAULT_CURRENCY.currencySymbol,
    };
  }

  /**
   * The list page's figures, over the staff its filters match. Active is
   * the portal user's flag, so the user join is always on.
   */
  stats(query: TStaffListQuery) {
    return this.entity.stats(
      query,
      {
        active: countWhere(`"user"."isActive" = true`),
        inactive: countWhere(`"user"."isActive" = false`),
        portalAccess: countWhere(`"staff"."portalAccess" = true`),
      },
      { access: [], _relations: ["user"] },
    );
  }

  /** Detail adds every payment, newest first. */
  async get(id: string, query: Partial<TQuery> = {}): Promise<IStaff> {
    const row = await this.entity.require(id, {
      access: [],
      _relations: query._relations ?? ["user"]
    });
    if (!(await this.canViewPay())) return withoutPay(row);
    const [totals, payments, symbol] = await Promise.all([
      this.totalsByStaff([row.id]),
      this.paymentsFor(row.id),
      this.businessCurrency(),
    ]);
    return {
      ...withPay(row, symbol, totals.get(row.id)),
      payments: payments.map(toPaymentPayload),
    };
  }

  /**
   * Record money handed to the staff member. Deliberately uncapped — the
   * amount is informational and nothing is derived from it.
   */
  async addPayment(
    id: string,
    input: TCreateStaffPaymentData,
  ): Promise<IMessageResponse> {
    const staff = await this.entity.require(id, { access: [] });
    const payType = payTypeOf(staff);
    const hourly = payType === EStaffPayType.HOURLY;
    const onDemand = payType === EStaffPayType.ON_DEMAND;
    if (hourly && input.hours === undefined) {
      throw new BadRequestException("Hours are required for hourly staff");
    }
    // Fixed staff take their total from the salary, so any total sent is dropped.
    if (onDemand && input.totalAmount === undefined) {
      throw new BadRequestException(
        "Total amount is required for on-demand staff",
      );
    }

    const hours = hourly ? (input.hours ?? null) : null;
    await this.payments.create({
      staffId: staff.id,
      paymentDate: input.paymentDate,
      payType,
      hours,
      // Hourly work is worth its hours at the rate of the day — kept on the
      // payment, so a later change of rate leaves the history as it was.
      totalAmount:
        hours !== null
          ? money(hours * Number(staff.salary ?? 0))
          : onDemand
            ? (input.totalAmount ?? null)
            : null,
      amount: input.amount,
      notes: input.notes ?? null,
    });
    return { message: "Payment added successfully" };
  }

  /**
   * Correct a recorded payment. Same rules as adding one, under the pay type
   * the payment was made with — not whatever the member is paid by today.
   */
  async updatePayment(
    id: string,
    paymentId: string,
    input: TUpdateStaffPaymentData,
  ): Promise<IMessageResponse> {
    const staff = await this.entity.require(id, { access: [] });
    // Looked up under its staff member, so one member's id never reaches
    // another's payment.
    const payment = await this.payments.get(
      { id: paymentId, staffId: staff.id },
      { access: [] },
    );
    if (!payment) throw new NotFoundException("Payment not found");

    const payType = paymentTypeOf(payment);
    // Only a change of hours re-prices the payment, at the current rate; a
    // correction to anything else keeps the total it was recorded with.
    const hoursChanged =
      input.hours !== undefined &&
      (payment.hours == null || Number(payment.hours) !== input.hours);
    await this.payments.update(
      payment.id,
      {
        ...(input.paymentDate !== undefined && {
          paymentDate: input.paymentDate,
        }),
        ...(input.amount !== undefined && { amount: input.amount }),
        ...(input.notes !== undefined && { notes: input.notes ?? null }),
        ...(payType === EStaffPayType.HOURLY
          ? hoursChanged && {
              hours: input.hours,
              totalAmount: money(
                (input.hours ?? 0) * Number(staff.salary ?? 0),
              ),
            }
          : payType === EStaffPayType.ON_DEMAND
            ? input.totalAmount !== undefined && {
                totalAmount: input.totalAmount,
              }
            : // A fixed-salary member has no per-payment total, whatever was sent.
              { totalAmount: null }),
      },
      undefined,
      { access: [] },
    );
    return { message: "Payment updated successfully" };
  }

  /**
   * One month of pay of one type (`query.payType`, or how they are paid now):
   * what it was worth, what was handed over, what is left. Only the month's
   * payments made under that type are counted.
   * The total is the monthly salary for fixed staff and the month's recorded
   * totals for hourly and on-demand staff. None of it caps `addPayment` — it is a
   * read-out, not a rule.
   */
  async slip(id: string, query: TStaffSlipQuery): Promise<IStaffSlip> {
    const staff = await this.entity.require(id, {
      access: [],
      _relations: ["user"],
    });
    const { month } = query;
    const payType = query.payType ?? payTypeOf(staff);
    const payments = (
      await this.paymentsFor(staff.id, {
        start: `${month}-01`,
        end: monthEnd(month),
      })
    ).filter((payment) => paymentTypeOf(payment) === payType);

    const paid = money(
      payments.reduce((sum, payment) => sum + Number(payment.amount), 0),
    );
    const salary = Number(staff.salary ?? 0);
    const total =
      payType === EStaffPayType.FIXED
        ? // The rate is a monthly salary only while they are paid monthly;
          // after that, all a monthly slip knows is what was handed over.
          payTypeOf(staff) === EStaffPayType.FIXED
          ? salary
          : paid
        : money(
            payments.reduce(
              (sum, payment) => sum + Number(payment.totalAmount ?? 0),
              0,
            ),
          );
    const hours =
      payType === EStaffPayType.HOURLY
        ? money(
            payments.reduce(
              (sum, payment) => sum + Number(payment.hours ?? 0),
              0,
            ),
          )
        : null;
    const totals = await this.totalsByStaff([staff.id]);

    return {
      month,
      payType,
      currencySymbol: currencyOf(staff, await this.businessCurrency())
        .currencySymbol,
      staff: {
        id: staff.id,
        name:
          staff.user?.fullName ||
          [staff.user?.firstName, staff.user?.lastName]
            .filter(Boolean)
            .join(" "),
        email: staff.user?.email ?? null,
        specialization: staff.specialization ?? null,
        payType: payTypeOf(staff),
        salary,
      },
      hours,
      total,
      paid,
      remaining: money(total - paid),
      totalPaid: totals.get(staff.id)?.paid ?? 0,
    };
  }

  /**
   * What staff were handed in one currency between two `YYYY-MM-DD` dates,
   * for the business dashboard. Null for a caller who may not see pay.
   */
  async payStats(input: {
    from: string;
    to: string;
    currency: string;
  }): Promise<NonNullable<IBusinessDashboardStats["staffPay"]> | null> {
    if (!(await this.canViewPay())) return null;
    const business = await this.businessCurrency();
    const qb = await this.payments.query(undefined, { access: [] });
    const row = await qb
      .innerJoin("payment.staff", "staff")
      // A member with no currency of their own is paid in the business's default.
      .andWhere(
        input.currency === business.currency
          ? "(staff.currency = :currency OR staff.currency IS NULL)"
          : "staff.currency = :currency",
      )
      .andWhere("payment.paymentDate BETWEEN :from AND :to")
      .select("COALESCE(SUM(payment.amount), 0)", "paid")
      .addSelect("COUNT(*)", "count")
      .setParameters(input)
      // An aggregate has no rows to order.
      .orderBy()
      .getRawOne<{ paid: string; count: string }>();

    return {
      paidAmount: money(Number(row?.paid ?? 0)),
      paymentsCount: Number(row?.count ?? 0),
    };
  }

  /** Payments for one staff member, newest first, optionally within a date range. */
  private async paymentsFor(
    staffId: string,
    range?: { start: string; end: string },
  ): Promise<StaffPaymentEntity[]> {
    // Scoped like any list of them (tenant, soft delete); the staff member
    // was already checked by whoever asks.
    const qb = await this.payments.query(undefined, { access: [] });
    qb.andWhere("payment.staffId = :staffId", { staffId })
      .orderBy("payment.paymentDate", "DESC")
      .addOrderBy("payment.createdAt", "DESC");
    if (range) {
      qb.andWhere("payment.paymentDate BETWEEN :start AND :end", range);
    }
    return qb.getMany();
  }

  /**
   * Lifetime paid and recorded totals per staff member, in one grouped query.
   * `total` stays null when no payment carried one, which is always the case
   * for fixed-salary staff.
   */
  private async totalsByStaff(
    staffIds: string[],
  ): Promise<Map<string, StaffTotals>> {
    const result = new Map<string, StaffTotals>();
    if (staffIds.length === 0) return result;

    const qb = await this.payments.query(undefined, { access: [] });
    const rows = await qb
      .andWhere("payment.staffId IN (:...staffIds)", { staffIds })
      .select("payment.staffId", "staffId")
      .addSelect("COALESCE(SUM(payment.amount), 0)", "paid")
      .addSelect("SUM(payment.totalAmount)", "total")
      .groupBy("payment.staffId")
      // A grouped sum has no rows to order by date.
      .orderBy()
      .getRawMany<{ staffId: string; paid: string; total: string | null }>();

    for (const row of rows) {
      const paid = money(Number(row.paid));
      const total = row.total === null ? null : money(Number(row.total));
      result.set(row.staffId, {
        paid,
        total,
        remaining: total === null ? null : money(total - paid),
      });
    }
    return result;
  }

  /**
   * Creates the portal user (`EUserLevels.STAFF`) via `beforeCreate`, then
   * grants its roles / direct permissions in the same transaction.
   */
  async create(
    grantor: TGrantor,
    input: TCreateStaffData,
  ): Promise<ICreateStaffResponse> {
    let staffUser!: UserEntity;
    let password!: string;

    const { user: _user, roleIds, permissionIds, ...fields } = input;
    // Pay type, rate and currency are set only by someone who may see pay.
    const {
      payType: _payType,
      salary: _salary,
      currency: _currency,
      ...withoutPayFields
    } = fields;
    const staffFields = (await this.canViewPay()) ? fields : withoutPayFields;
    if (permissionIds?.length) {
      await this.permissions.assertGrantable(grantor, permissionIds);
    }

    const staff = await this.entity.create(staffFields,
      {
        beforeCreate: async (data, manager) => {
          const created = await this.users.createUser(
            input.user,
            EUserLevels.STAFF,
            manager,
          );
          staffUser = created.user;
          password = created.password;
          return { ...data, userId: staffUser.id };
        },
        afterCreate: async (_row, manager) => {
          if (roleIds?.length) {
            await this.permissions.setUserRoles(staffUser.id, roleIds, manager);
          }
          if (permissionIds?.length) {
            await this.permissions.setUserPermissions(
              staffUser.id,
              permissionIds,
              manager,
            );
          }
        },
      },
    );

    this.logger.log(`Staff created: ${staff.id}`);
    return {
      message: "Staff created successfully",
      credentials: { email: staffUser.email, password },
    };
  }

  /** `roleIds` / `permissionIds` replace the current grants when present. */
  async update(
    grantor: TGrantor,
    id: string,
    input: TUpdateStaffData,
  ): Promise<IMessageResponse> {
    const {
      user,
      specialization,
      experience,
      portalAccess,
      payType,
      salary,
      currency,
      roleIds,
      permissionIds,
    } = input;
    const existing = await this.entity.require(id, {
      access: [],
      _relations: ["user"],
    });
    if (permissionIds?.length) {
      await this.permissions.assertGrantable(grantor, permissionIds);
    }

    await this.entity.update(
      id,
      {
        specialization,
        experience,
        portalAccess,
        // Pay type, rate and currency are set only by someone who may see pay.
        ...((await this.canViewPay()) && { payType, salary, currency }),
      },
      {
        afterUpdate: async (row, manager) => {
          if (!row.userId) return;
          if (roleIds) {
            await this.permissions.setUserRoles(row.userId, roleIds, manager);
          }
          if (permissionIds) {
            await this.permissions.setUserPermissions(
              row.userId,
              permissionIds,
              manager,
            );
          }
        },
      },
      { access: [] },
    );


    if (user && existing.userId) {
      await this.users.updateUser(existing.userId, user);
    }

    this.logger.log(`Staff updated: ${existing.id}`);
    return { message: "Staff updated successfully" };
  }

  /** Soft delete — the staff member can no longer log in until restored. */
  async remove(id: string): Promise<IMessageResponse> {
    const row = await this.entity.softDelete(id, undefined, { access: [] });
    if (row.userId) await this.users.setActive(row.userId, false);
    return { message: "Staff deleted successfully" };
  }

  async restore(id: string): Promise<IMessageResponse> {
    const row = await this.entity.restore(id, { access: [] });
    if (row.userId) await this.users.setActive(row.userId, true);
    return { message: "Staff restored successfully" };
  }
}
