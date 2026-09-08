import type { IBusinessIntegration } from "@payback-billing/contracts";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import { useI18n } from "~/hooks";

export function IntegrationsSection({
  integrations,
}: {
  integrations: IBusinessIntegration[];
}) {
  const { t } = useI18n();

  return (
    <section id="integrations" className="scroll-mt-20 space-y-2">
      <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
        {t("businesses.detail.integrations")}
      </h2>
      {integrations.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t("businesses.detail.noIntegrations")}
        </p>
      ) : (
        <div className="rounded-xl border border-border/70">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("common.fields.type")}</TableHead>
                <TableHead>{t("common.fields.status")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {integrations.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-medium">{row.type}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {row.isEnabled
                      ? t("common.status.enabled")
                      : t("common.status.disabled")}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  );
}
