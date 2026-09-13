import { Ban } from "lucide-react";
import type { IApiKey, IPaginatedResponse } from "@payback-billing/contracts";
import { useMemo } from "react";
import { DataTable, type TableColumnDef } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import { useOp, type OpsStore } from "~/ops";

/**
 * The business's API keys — reads api-key's own list and revoke ops out of
 * the page store, so a host page only picks them and drops this in.
 */
export function ApiKeysSection({
  store,
  title,
}: {
  store: OpsStore;
  title: string;
}) {
  const { t } = useI18n();
  const listOp = useOp(store, "listApiKeys");
  const revokeApiKey = useOp(store, "revokeApiKey");
  const apiKeys =
    listOp.kind === "query"
      ? ((listOp.data as IPaginatedResponse<IApiKey> | undefined)?.data ?? [])
      : [];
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
          !row.original.revokedAt &&
          revokeApiKey.kind === "mutation" &&
          revokeApiKey.allowed ? (
            // Keys are revoked, never deleted — label the action as such.
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="text-destructive"
              disabled={revokeApiKey.isPending}
              onClick={() => revokeApiKey.run({ id: row.original.id })}
            >
              <Ban className="size-3.5" />
              {t("apiKeys.list.revoke")}
            </Button>
          ) : null,
      },
    ],
    [t, formatDate, revokeApiKey],
  );

  return (
    <section id="apiKeys" className="scroll-mt-20 space-y-2">
      <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
        {title}
      </h2>
      <DataTable
        columns={columns}
        items={apiKeys}
        emptyText={t("apiKeys.list.empty")}
      />
    </section>
  );
}
