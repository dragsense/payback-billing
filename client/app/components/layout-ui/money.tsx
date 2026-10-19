import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "~/components/ui/tooltip";
import { useI18n } from "~/hooks";
import { compactMoney, type MoneyUnit } from "~/lib/money";
import { cn } from "~/lib/utils";

export type MoneyProps = MoneyUnit & {
  value: number | null | undefined;
  /**
   * Shorten from this amount up. Default 100,000; dashboard tiles pass a
   * lower one so every figure on them reads at a glance.
   */
  threshold?: number;
  /** Put before the amount — `"-"` for a deduction shown as a positive figure. */
  prefix?: string;
  /** Shown above the exact amount in the tooltip, e.g. "Collected". */
  label?: string;
  /** Most decimals the exact figure shows (default 2) — 8 for a unit price. */
  decimals?: number;
  className?: string;
};

/**
 * A money amount, wherever one is shown. Big amounts are shortened
 * ("PKR 1.13M") and carry a tooltip with the exact figure; small ones render
 * as plain text. The shortening is display only — nothing rounded here is
 * ever stored or summed.
 *
 * @example
 * <Money value={billing.amount} currency={billing.billingCurrency} />
 * <Money value={staff.salary} symbol={staff.currencySymbol} />
 */
export function Money({
  value,
  currency,
  symbol,
  threshold,
  prefix = "",
  label,
  decimals,
  className,
}: MoneyProps) {
  const { intlLocale } = useI18n();
  const amount = compactMoney(
    Number(value ?? 0),
    { currency, symbol },
    intlLocale,
    threshold,
    decimals,
  );

  if (!amount.isCompact) {
    return (
      <span className={cn("tabular-nums", className)}>
        {prefix}
        {amount.text}
      </span>
    );
  }

  const full = `${prefix}${amount.full}`;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          tabIndex={0}
          aria-label={label ? `${label}: ${full}` : full}
          className={cn(
            "cursor-help rounded-sm tabular-nums underline decoration-current/40 decoration-dotted underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring",
            className,
          )}
        >
          {prefix}
          {amount.text}
        </span>
      </TooltipTrigger>
      <TooltipContent
        side="top"
        sideOffset={6}
        className="flex-col items-start gap-0.5 px-3 py-2"
      >
        {label ? (
          <span className="text-[11px] font-medium opacity-70">{label}</span>
        ) : null}
        <span className="text-sm font-semibold tabular-nums">{full}</span>
      </TooltipContent>
    </Tooltip>
  );
}
