import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { Plus, Printer } from "lucide-react";
import {
  EStaffPayType,
  type IStaff,
  type IStaffSlip,
} from "@payback-billing/contracts";
import { DetailStat, Money } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { useI18n } from "~/hooks";
import { cn } from "~/lib/utils";
import { useMaybeOp, type OpsStore } from "~/ops";
import { staffService } from "../../api";
import {
  currentMonth,
  formatAmount,
  STAFF_PAY_TYPE_KEYS,
  STAFF_RATE_KEYS,
} from "../../format";

/** Amount colours: money paid out, money still owed, money paid over the total. */
const TONE = {
  paid: "text-emerald-700 dark:text-emerald-400",
  due: "text-amber-700 dark:text-amber-400",
  over: "text-rose-700 dark:text-rose-400",
} as const;

/**
 * How this staff member is paid: the lifetime figures, and one month at a
 * glance. The month's figures cover one pay type — theirs by default — and
 * come from `getStaffSlip`; `Print` opens the
 * server-rendered slip in a new tab, which carries its own print layout.
 *
 * Both ops are optional on the page's pack — without `getStaffSlip` the
 * monthly panel is left out, without `addStaffPayment` the button is.
 */
export function PaySection({
  store,
  staff,
}: {
  store: OpsStore;
  staff: IStaff;
}) {
  const { t, intlLocale } = useI18n();
  const [month, setMonth] = useState(currentMonth);
  const slipOp = useMaybeOp(store, "getStaffSlip");
  const addPayment = useMaybeOp(store, "addStaffPayment");
  const amount = (value: number) => (
    <Money value={value} symbol={staff.currencySymbol} />
  );
  const payType = staff.payType ?? EStaffPayType.FIXED;
  const [slipType, setSlipType] = useState<EStaffPayType>(payType);

  const setSlipParams = slipOp?.kind === "query" ? slipOp.setParams : undefined;
  // The slip op is idle until it knows both the staff member and the month.
  useEffect(() => {
    if (!month || !setSlipParams) return;
    setSlipParams({ id: staff.id, month, payType: slipType });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [staff.id, month, slipType]);

  const showSlip = slipOp?.kind === "query" && slipOp.allowed;
  const slip = showSlip ? ((slipOp.data as IStaffSlip | null) ?? null) : null;
  const overpaid = (slip?.remaining ?? 0) < 0;

  return (
    <section id="pay" className="scroll-mt-20 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
          {t("staff.pay.section")}
        </h2>
        {addPayment?.kind === "mutation" && addPayment.allowed ? (
          <Button type="button" size="sm" onClick={() => addPayment.open(staff)}>
            <Plus className="size-3.5" />
            {t("staff.pay.addPayment")}
          </Button>
        ) : null}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <DetailStat
          label={t(STAFF_RATE_KEYS[payType])}
          value={amount(staff.salary ?? 0)}
          hint={t(STAFF_PAY_TYPE_KEYS[payType])}
        />
        <DetailStat
          label={t("staff.pay.totalPaid")}
          value={amount(staff.totalPaid ?? 0)}
        />
        {/* A fixed salary has no lifetime total — nothing records which months they worked. */}
        {staff.totalRemaining != null ? (
          <DetailStat
            label={t(
              staff.totalRemaining < 0
                ? "staff.pay.slipOverpaid"
                : "staff.pay.totalRemaining",
            )}
            value={amount(Math.abs(staff.totalRemaining))}
            hint={t("staff.pay.ofTotal", {
              total: formatAmount(
                staff.totalAmount ?? 0,
                staff.currencySymbol,
                intlLocale,
              ),
            })}
          />
        ) : null}
      </div>

      {showSlip ? (
        <div className="rounded-xl border border-border/70 p-4">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
            <h3 className="text-sm font-semibold">{t("staff.pay.slip")}</h3>
            <div className="flex items-end gap-2">
              <div className="space-y-1">
                <Label htmlFor="staff-slip-month" className="text-xs">
                  {t("staff.pay.slipMonth")}
                </Label>
                <Input
                  id="staff-slip-month"
                  type="month"
                  className="h-8 w-40"
                  value={month}
                  onChange={(event) => setMonth(event.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="staff-slip-type" className="text-xs">
                  {t("staff.pay.type")}
                </Label>
                <Select
                  value={slipType}
                  onValueChange={(value) => setSlipType(value as EStaffPayType)}
                >
                  <SelectTrigger id="staff-slip-type" className="h-8 w-36">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.values(EStaffPayType).map((value) => (
                      <SelectItem key={value} value={value}>
                        {t(STAFF_PAY_TYPE_KEYS[value])}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {slip ? (
                <Button type="button" size="sm" variant="outline" asChild>
                  <a
                    href={staffService.slipPrintUrl(
                      staff.id,
                      slip.month,
                      slip.payType,
                    )}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Printer className="size-3.5" />
                    {t("staff.pay.print")}
                  </a>
                </Button>
              ) : null}
            </div>
          </div>

          {slipOp.isError ? (
            <p className="text-sm text-destructive">
              {slipOp.error?.message ?? t("staff.pay.failed")}
            </p>
          ) : !slip ? (
            <p className="text-sm text-muted-foreground">
              {t("staff.pay.loading")}
            </p>
          ) : (
            <dl>
              {/* Total is the monthly salary, or the month's totals for hourly and on-demand staff. */}
              {slip.hours !== null ? (
                <SlipRow label={t("staff.pay.hours")} value={slip.hours} />
              ) : null}
              <SlipRow label={t("staff.pay.slipTotal")} value={amount(slip.total)} />
              <SlipRow
                label={t("staff.pay.slipPaid")}
                value={amount(slip.paid)}
                tone="paid"
              />
              <SlipRow
                label={t(
                  overpaid ? "staff.pay.slipOverpaid" : "staff.pay.slipRemaining",
                )}
                value={amount(Math.abs(slip.remaining))}
                tone={overpaid ? "over" : "due"}
              />
            </dl>
          )}
        </div>
      ) : null}
    </section>
  );
}

function SlipRow({
  label,
  value,
  tone,
}: {
  label: string;
  value: ReactNode;
  tone?: keyof typeof TONE;
}) {
  return (
    <div className="flex items-baseline justify-between gap-2 border-b border-border/40 py-1.5 last:border-0">
      <dt className={cn("text-sm text-muted-foreground", tone && "font-medium")}>
        {label}
      </dt>
      <dd
        className={cn(
          "text-sm tabular-nums",
          tone && "font-semibold",
          tone && TONE[tone],
        )}
      >
        {value}
      </dd>
    </div>
  );
}
