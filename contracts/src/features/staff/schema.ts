import { z } from "zod";
import {
  queryDateRangeSchema,
  querySchema,
  timestampSchema,
} from "../../common/schema";
import { field } from "../../lib/field-meta";
import {
  createUserSchema,
  updateUserSchema,
  userSchema,
} from "../user/schema";
import { ESubscriptionBillingCurrency } from "../subscription/enum";
import { EStaffPayType } from "./enum";

const STAFF_PAY_TYPE_OPTIONS = [
  { label: "Monthly", value: EStaffPayType.FIXED },
  { label: "Hourly", value: EStaffPayType.HOURLY },
  { label: "On demand", value: EStaffPayType.ON_DEMAND },
];

const staffPayTypeSchema = z.nativeEnum(EStaffPayType);

/** One payment as the API returns it. */
export const staffPaymentSchema = z.object({
  id: z.string().uuid(),
  /** `YYYY-MM-DD`. */
  paymentDate: z.string(),
  /** The pay type the payment was made under — not always today's. */
  payType: staffPayTypeSchema,
  /** Hours worked, for a payment made at an hourly rate. Null otherwise. */
  hours: z.number().nullable(),
  /**
   * What the work was worth: hours × the hourly rate of the day for hourly
   * staff, typed in for on-demand staff. Null for fixed-salary staff.
   */
  totalAmount: z.number().nullable(),
  /** What was actually handed over. */
  amount: z.number(),
  notes: z.string().nullable(),
});

export const staffSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid().nullable(),
  tenantId: z.string().uuid().nullable(),
  specialization: z.string().nullable(),
  experience: z.number().int().nullable(),
  /** Whether this staff member may use the business portal. */
  portalAccess: z.boolean().optional(),
  /**
   * The pay fields below are present only for a caller who may see pay
   * (`staff:view_pay`); for anyone else the row arrives without them.
   */
  payType: staffPayTypeSchema.optional(),
  /**
   * The current rate: monthly salary for fixed staff, per hour for hourly
   * staff, the usual rate for on-demand staff.
   */
  salary: z.number().optional(),
  /** The currency they are paid in — their own, or the business's default. */
  currency: z.string().optional(),
  /** What to put before every amount here: that currency's symbol or code. */
  currencySymbol: z.string().optional(),
  /** Sum of every payment ever made to them. */
  totalPaid: z.number().optional(),
  /**
   * Every recorded total added up. Hourly and on-demand only — a fixed salary has no
   * lifetime total, since nothing records which months they worked.
   */
  totalAmount: z.number().nullable().optional(),
  /** `totalAmount − totalPaid`. Null wherever `totalAmount` is. */
  totalRemaining: z.number().nullable().optional(),
  /** Newest first; present on the detail endpoint only. */
  payments: z.array(staffPaymentSchema).optional(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
  /** `user.roles` / `user.permissions` present when requested via `_relations`. */
  user: userSchema
    .extend({
      roles: z.array(z.object({ roleId: z.string().uuid() })).optional(),
      permissions: z
        .array(z.object({ permissionId: z.string().uuid() }))
        .optional(),
    })
    .nullish(),
});


const emptyToNull = (v: unknown) =>
  v === "" || v === undefined || v === null ? null : v;

/** A cleared number input — "not given", rather than a 0 the user never typed. */
const emptyToUndefined = (v: unknown) =>
  v === "" || v === null ? undefined : v;

/** POST /staff — portal user + optional specialization/experience (Payback). */
export const createStaffSchema = z.object({
  user: createUserSchema,
  specialization: field(
    z.preprocess(
      emptyToNull,
      z.string().max(255).nullable().optional(),
    ),
    {
      type: "text",
      label: "Specialization",
      order: 4,
    },
  ),
  experience: field(
    z.preprocess(
      emptyToNull,
      z.coerce.number().int().min(0).max(80).nullable().optional(),
    ),
    {
      type: "number",
      label: "Experience (years)",
      order: 5,
    },
  ),
  payType: field(staffPayTypeSchema.default(EStaffPayType.FIXED), {
    type: "select",
    label: "Pay type",
    order: 6,
    options: STAFF_PAY_TYPE_OPTIONS,
  }),
  /**
   * The current rate: monthly salary for fixed staff, per hour for hourly
   * staff, the usual rate for on-demand staff.
   */
  salary: field(
    z.coerce.number().min(0, "Rate cannot be negative").default(0),
    {
      type: "number",
      label: "Current rate",
      order: 7,
    },
  ),
  /**
   * The currency they are paid in. Left empty, they follow the default
   * currency in the business's settings.
   */
  currency: field(
    z.preprocess(
      emptyToUndefined,
      z.nativeEnum(ESubscriptionBillingCurrency).optional(),
    ),
    {
      type: "select",
      label: "Currency",
      placeholder: "Business default",
      order: 8,
      options: Object.values(ESubscriptionBillingCurrency).map((value) => ({
        label: value,
        value,
      })),
    },
  ),
  /**
   * Whether this staff member may use the business portal. Off keeps the
   * record and its history, and turns every portal request away.
   */
  portalAccess: field(z.boolean().optional(), {
    type: "switch",
    label: "Portal access",
    order: 8,
  }),
  /** Roles granted to the staff user (`user_roles`) — replaces on update. */
  roleIds: field(z.array(z.string().uuid()).optional(), {
    type: "hidden",
    label: "Roles",
    order: 6,
  }),
  /** Direct grants on top of roles (`user_permissions`) — replaces on update. */
  permissionIds: field(z.array(z.string().uuid()).optional(), {
    type: "hidden",
    label: "Permissions",
    order: 7,
  }),
});

/** PATCH /staff/:id — same form as create, all optional. */
export const updateStaffSchema = createStaffSchema.partial().extend({
  user: updateUserSchema.optional(),
});

/**
 * POST /staff/:id/payments — money handed over. Never capped.
 *
 * `hours` applies to hourly staff only, and is required for them: the total
 * is worked out as hours × their current hourly rate.
 *
 * `totalAmount` is what the work was worth and only applies to on-demand
 * staff; for fixed-salary staff the total comes from their monthly salary, so
 * the field is hidden on the form and ignored by the API.
 */
export const createStaffPaymentSchema = z.object({
  paymentDate: field(
    // The date picker hands over a Date; the payment keeps a calendar day.
    z.preprocess(
      (v) =>
        v instanceof Date && !Number.isNaN(v.getTime())
          ? `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, "0")}-${String(v.getDate()).padStart(2, "0")}`
          : v,
      z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Payment date is required"),
    ),
    {
      type: "date",
      label: "Payment date",
      required: true,
      order: 1,
    },
  ),
  hours: field(
    z.preprocess(
      emptyToUndefined,
      z.coerce
        .number()
        .positive("Hours must be more than 0")
        .max(100000, "Hours are too large")
        .optional(),
    ),
    {
      type: "number",
      label: "Hours worked",
      order: 2,
    },
  ),
  totalAmount: field(
    z.preprocess(
      emptyToUndefined,
      z.coerce.number().min(0, "Total cannot be negative").optional(),
    ),
    {
      type: "number",
      label: "Total amount",
      order: 3,
    },
  ),
  amount: field(z.coerce.number().positive("Amount must be more than 0"), {
    type: "number",
    label: "Paid amount",
    required: true,
    order: 4,
  }),
  notes: field(
    z.preprocess(emptyToNull, z.string().max(2000).nullable().optional()),
    {
      type: "textarea",
      label: "Notes",
      order: 5,
    },
  ),
});

/** PATCH /staff/:id/payments/:paymentId — same fields, all optional. */
export const updateStaffPaymentSchema = createStaffPaymentSchema.partial();

/**
 * GET /staff/:id/slip?month=YYYY-MM&payType=hourly — `payType` picks which of
 * the month's payments the slip covers, and defaults to how they are paid now.
 */
export const staffSlipQuerySchema = z.object({
  month: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Month must look like 2026-09"),
  payType: staffPayTypeSchema.optional(),
});

/**
 * One month of pay of one type for one staff member — only the payments made
 * under `payType` are counted. The total comes from the monthly
 * salary for fixed staff, and from the month's `totalAmount` entries for
 * hourly and on-demand staff. None of it caps what can be paid.
 */
export const staffSlipSchema = z.object({
  month: z.string(),
  /** The pay type this slip covers. */
  payType: staffPayTypeSchema,
  /** The symbol or code of the currency they are paid in. */
  currencySymbol: z.string(),
  staff: z.object({
    id: z.string().uuid(),
    name: z.string(),
    email: z.string().nullable(),
    specialization: z.string().nullable(),
    payType: staffPayTypeSchema,
    salary: z.number(),
  }),
  /** Hours recorded in the month. Null unless they are paid by the hour. */
  hours: z.number().nullable(),
  /** Monthly salary (fixed) or the month's totals added up (hourly, on demand). */
  total: z.number(),
  /** Sum of the amounts actually paid in the month. */
  paid: z.number(),
  /** `total − paid`, negative when they were paid over the total. */
  remaining: z.number(),
  /** Sum of every payment ever made to them. */
  totalPaid: z.number(),
});


/**
 * Staff list filters — `search` spans the user's name, email and
 * specialization; `isActive` is that user's login state.
 */
export const staffListQuerySchema = querySchema.extend({
  search: field(z.string().optional(), {
    type: "text",
    label: "Search",
    placeholder: "Name, email or specialization",
    order: 1,
  }),
  isActive: field(z.coerce.boolean().optional(), {
    type: "switch",
    label: "Active only",
    filter: "bool",
    filterColumn: "user.isActive",
    order: 2,
  }),
  payType: field(staffPayTypeSchema.optional(), {
    type: "select",
    label: "Pay type",
    filter: "eq",
    order: 3,
    options: STAFF_PAY_TYPE_OPTIONS,
  }),
  createdAt: field(queryDateRangeSchema, {
    type: "dateRange",
    label: "Added",
    filter: "between",
    order: 4,
  }),
});
