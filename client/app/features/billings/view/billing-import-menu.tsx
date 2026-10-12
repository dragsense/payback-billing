import { ChevronDown, FileSpreadsheet, Landmark, Upload } from "lucide-react";
import { Button } from "~/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import { useI18n } from "~/hooks";
import { useMaybeOp, type OpsStore } from "~/ops";

/**
 * The billings "Import" button, as a choice of two:
 *
 * - **Tax import** — the FBR DSI template, read by its fixed columns and
 *   optionally filed with the tax authorities (`importBillingsExcel`).
 * - **General import** — any sheet of invoices, its columns mapped by the
 *   user (`importBillingsGeneral`).
 *
 * `payload` goes to whichever dialog opens — a company page passes its
 * company, so every imported invoice is billed to it.
 */
export function BillingImportMenu({
  store,
  payload,
  size = "default",
}: {
  store: OpsStore;
  payload?: { companyId: string; companyName?: string | null };
  size?: "default" | "sm";
}) {
  const { t } = useI18n();
  const tax = useMaybeOp(store, "importBillingsExcel");
  const general = useMaybeOp(store, "importBillingsGeneral");
  if (!tax?.allowed && !general?.allowed) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" size={size}>
          <Upload className={size === "sm" ? "size-3.5" : "size-4"} />
          {t("billings.actions.import")}
          <ChevronDown className="size-3.5 opacity-70" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        {tax?.allowed ? (
          <DropdownMenuItem
            className="items-start gap-3"
            onSelect={() => tax.open(payload)}
          >
            <Landmark className="mt-0.5 size-4" />
            <span className="grid gap-0.5">
              {t("billings.actions.importTax")}
              <span className="text-xs text-muted-foreground">
                {t("billings.actions.importTaxHint")}
              </span>
            </span>
          </DropdownMenuItem>
        ) : null}
        {general?.allowed ? (
          <DropdownMenuItem
            className="items-start gap-3"
            onSelect={() => general.open(payload)}
          >
            <FileSpreadsheet className="mt-0.5 size-4" />
            <span className="grid gap-0.5">
              {t("billings.actions.importGeneral")}
              <span className="text-xs text-muted-foreground">
                {t("billings.actions.importGeneralHint")}
              </span>
            </span>
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
