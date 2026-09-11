import { Trash2 } from "lucide-react";
import type { IApiKey } from "@payback-billing/contracts";
import { useMemo } from "react";
import { DataTable, type TableColumnDef } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import type { OpView } from "~/ops";

export function ApiKeysSection({
  apiKeys,
  revokeApiKey,
}: {
  apiKeys: IApiKey[];
  revokeApiKey: Extract<OpView, { kind: "mutation" }>;
}) {
  const { t } = useI18n();
  const { formatDate } = useDateFormat();

  const columns = useMemo<TableColumnDef<IApiKey>[]>(
    () => [
      {
        id: "name",
        header: t("common.fields.name"),
        meta: { className: "min-w-0" },
        cell: ({ row }) => (
          <>
            <p className="truncate font-medium">{row.original.name}</p>
            <p className="truncate text-xs text-muted-foreground">
              {row.original.keyPrefix}
              {row.original.expiresAt
                ? ` · ${t("apiKeys.list.expiresOn", {
                    date: formatDate(row.original.expiresAt),
                  })}`
                : ` · ${t("apiKeys.list.neverExpires")}`}
            </p>
          </>
        ),
      },
      {
        id: "status",
        header: t("common.fields.status"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) => {
          const revoked = Boolean(row.original.revokedAt);
          const expired =
            !revoked &&
            row.original.expiresAt != null &&
            new Date(row.original.expiresAt).getTime() <= Date.now();
          return revoked
            ? t("apiKeys.list.revoked")
            : expired
              ? t("apiKeys.list.expired")
              : t("common.status.active");
        },
      },
      {
        id: "actions",
        header: t("common.fields.actions"),
        meta: { align: "right" },
        cell: ({ row }) =>
          !row.original.revokedAt && revokeApiKey.allowed ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-7"
              aria-label={t("apiKeys.list.revoke")}
              onClick={() => revokeApiKey.run({ id: row.original.id })}
            >
              <Trash2 className="size-3.5" />
            </Button>
          ) : null,
      },
    ],
    [t, formatDate, revokeApiKey],
  );

  return (
    <section id="apiKeys" className="scroll-mt-20 space-y-2">
      <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
        {t("businesses.detail.apiKeys")}
      </h2>
      <DataTable
        columns={columns}
        items={apiKeys}
        emptyText={t("businesses.detail.noApiKeys")}
      />
    </section>
  );
}
