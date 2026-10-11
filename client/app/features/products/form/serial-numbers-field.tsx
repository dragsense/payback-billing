import { EProductTrackingType, type IProduct } from "@payback-billing/contracts";
import { Label } from "~/components/ui/label";
import { Textarea } from "~/components/ui/textarea";
import { useI18n } from "~/hooks";

export const isSerialTracked = (product: IProduct | null | undefined) =>
  product?.trackingType === EProductTrackingType.SERIAL;

/** What was typed, as serial numbers: one per line (or comma), blanks dropped. */
export const parseSerials = (text: string): string[] =>
  text
    .split(/[\n,]+/)
    .map((serial) => serial.trim())
    .filter(Boolean);

/**
 * Where the serial / IMEI numbers of a received line are typed or scanned —
 * one per line. It says how many it has against how many units the line
 * brings in, because the two have to match before the line can be saved.
 */
export function SerialNumbersField({
  value,
  onChange,
  units,
}: {
  value: string;
  onChange: (value: string) => void;
  /** How many units the line brings into stock. */
  units: number;
}) {
  const { t } = useI18n();
  const count = parseSerials(value).length;
  const mismatch = count !== units;

  return (
    <div className="space-y-1.5">
      <Label className="text-xs text-muted-foreground">
        {t("products.serials.label")}
      </Label>
      <Textarea
        rows={4}
        value={value}
        aria-invalid={mismatch}
        placeholder={t("products.serials.placeholder")}
        onChange={(e) => onChange(e.target.value)}
      />
      <p
        className={
          mismatch ? "text-xs text-destructive" : "text-xs text-muted-foreground"
        }
      >
        {t("products.serials.count", { count, units })}
      </p>
    </div>
  );
}
