import { useState } from "react";
import { ChevronDown, FileText, FlaskConical, Landmark } from "lucide-react";
import {
  EIntegrationEnvironment,
  EIntegrationSubmissionStatus,
  type EIntegrationType,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import { useApiQueryKeyed, useI18n } from "~/hooks";
import { API_BASE_URL } from "~/lib/api";
import { billingsService } from "../api";
import { billingKeys } from "../query-keys";

/**
 * "View invoice", asking which copy: the commercial invoice, or the one filed
 * with a tax authority — that copy carries the authority's logo, its invoice
 * numbers and their QR code. The choice is sent to the server as `?type=`.
 * Each tax copy also comes from the sandbox account (`&environment=SANDBOX`), to
 * check how a sandbox submission prints — until the billing is filed with that
 * authority in production, after which only the live copy is offered.
 * Only copies that were actually submitted are offered; with none, the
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
  // This billing's own options — they carry its live filing status.
  const query = useApiQueryKeyed(
    billingKeys.integrations(billingId),
    () => billingsService.listIntegrations(billingId),
    { enabled: opened, staleTime: 60_000 },
  );
  const all = query.data ?? [];
  // A tax copy exists only once that account accepted the invoice; the sandbox
  // copy goes away once the invoice is filed for real.
  const options = all.filter(
    (option) => option.status === EIntegrationSubmissionStatus.SUBMITTED,
  );
  const sandboxOptions = all.filter(
    (option) =>
      option.status !== EIntegrationSubmissionStatus.SUBMITTED &&
      option.sandboxStatus === EIntegrationSubmissionStatus.SUBMITTED,
  );
  const base = `${API_BASE_URL}/billings/${billingId}/invoice`;
  const open = (type?: EIntegrationType, sandbox = false) =>
    window.open(
      type
        ? `${base}?type=${type}${sandbox ? `&environment=${EIntegrationEnvironment.SANDBOX}` : ""}`
        : base,
      "_blank",
      "noreferrer",
    );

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
        {sandboxOptions.length > 0 ? <DropdownMenuSeparator /> : null}
        {sandboxOptions.map(({ type }) => (
          <DropdownMenuItem key={`${type}-sandbox`} onSelect={() => open(type, true)}>
            <FlaskConical className="size-4" />
            {t("billings.invoiceMenu.taxSandbox", { type })}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
