import { CreditCard, UserRound } from "lucide-react";
import { Button } from "~/components/ui/button";
import { useI18n } from "~/hooks";
import type { OpView } from "~/ops";
import type { ClientDetailRow } from "./types";

type MutationOp = Extract<OpView, { kind: "mutation" }>;

export function ClientDetailSidebar({
  client,
  assign,
}: {
  client: ClientDetailRow;
  assign: MutationOp;
}) {
  const { t } = useI18n();
  const name = client.user
    ? `${client.user.firstName ?? ""} ${client.user.lastName ?? ""}`.trim()
    : null;

  return (
    <aside className="space-y-4 rounded-xl border border-border/70 bg-muted/20 p-4">
      <div className="flex items-center gap-3">
        <div className="flex size-12 items-center justify-center rounded-full bg-primary/10">
          <UserRound className="size-6 text-primary" />
        </div>
        <div className="min-w-0">
          <p className="truncate font-medium">
            {name || t("common.status.dash")}
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {client.user?.email ?? t("common.status.dash")}
          </p>
        </div>
      </div>

      <div className="space-y-2 border-t border-border/60 pt-4">
        {assign.allowed ? (
          <Button
            type="button"
            className="w-full"
            onClick={() => assign.open({ clientId: client.id })}
          >
            <CreditCard className="size-4" />
            {t("clients.assign.title")}
          </Button>
        ) : null}
      </div>
    </aside>
  );
}
