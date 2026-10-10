import { useState } from "react";
import { ChevronDown, FileText, Landmark } from "lucide-react";
import type { EIntegrationType } from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import { useI18n } from "~/hooks";
import { API_BASE_URL } from "~/lib/api";
import { useEnabledIntegrations } from "../form/filing-choice";

/**
 * "View invoice", asking which copy: the commercial invoice, or the one filed
 * with a tax authority — that copy carries the authority's logo, its invoice
 * numbers and their QR code. The choice is sent to the server as `?type=`.
 * Only the authorities the business has enabled are offered; with none, the
 * commercial invoice is the only choice.
 */
export function InvoiceMenu({
  billingId,
  variant = "secondary",
  size = "default",
  className,
}: {
  billingId: string;
  variant?: "secondary" | "ghost" | "outline";
  size?: "default" | "sm";
  className?: string;
}) {
  const { t } = useI18n();
  // Asked for once the menu is first opened, not per row of a list.
  const [opened, setOpened] = useState(false);
  const { options } = useEnabledIntegrations(opened);
  const base = `${API_BASE_URL}/billings/${billingId}/invoice`;
  const open = (type?: EIntegrationType) =>
    window.open(type ? `${base}?type=${type}` : base, "_blank", "noreferrer");

  return (
    <DropdownMenu onOpenChange={(next) => next && setOpened(true)}>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant={variant} size={size} className={className}>
          <FileText className={size === "sm" ? "size-3.5" : "size-4"} />
          {t("billings.actions.invoice")}
          <ChevronDown className="size-3.5 opacity-70" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-52">
        <DropdownMenuLabel>{t("billings.invoiceMenu.title")}</DropdownMenuLabel>
        <DropdownMenuItem onSelect={() => open()}>
          <FileText className="size-4" />
          {t("billings.invoiceMenu.standard")}
        </DropdownMenuItem>
        {options.length > 0 ? <DropdownMenuSeparator /> : null}
        {options.map(({ type }) => (
          <DropdownMenuItem key={type} onSelect={() => open(type)}>
            <Landmark className="size-4" />
            {t("billings.invoiceMenu.tax", { type })}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
