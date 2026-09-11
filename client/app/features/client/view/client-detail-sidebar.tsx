import { UserRound } from "lucide-react";
import { useI18n } from "~/hooks";
import type { ClientDetailRow } from "./types";

/**
 * The client's own identity. Subscription actions live on the subscriptions
 * card, next to the rows they act on.
 */
export function ClientDetailSidebar({ client }: { client: ClientDetailRow }) {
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
    </aside>
  );
}
