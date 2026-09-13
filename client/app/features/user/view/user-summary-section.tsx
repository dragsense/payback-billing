import type { IAuthUser } from "@payback-billing/contracts";
import { useEffect } from "react";
import { useI18n } from "~/hooks";
import { useOp, type OpsStore } from "~/ops";

/**
 * The person behind a record — read through user's own `getUser` op, so the
 * host page passes an id and nothing else. Falls back to `fallback` (e.g. the
 * user embedded on a parent row) while the op loads or when it isn't picked.
 */
export function UserSummarySection({
  store,
  userId,
  title,
  fallback,
  id = "owner",
}: {
  store: OpsStore;
  userId?: string | null;
  title: string;
  fallback?: Pick<IAuthUser, "firstName" | "lastName" | "email"> | null;
  /** Anchor id — detail navs scroll to it. */
  id?: string;
}) {
  const { t } = useI18n();
  const userOp = useOp(store, "getUser");

  useEffect(() => {
    if (userId && userOp.kind === "query") userOp.setParams({ id: userId });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const user =
    (userOp.kind === "query"
      ? (userOp.data as IAuthUser | null | undefined)
      : undefined) ?? fallback;

  const name = user
    ? `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim()
    : null;

  return (
    <section id={id} className="scroll-mt-20 space-y-2">
      <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
        {title}
      </h2>
      <p className="text-sm break-words">
        {name || t("common.status.dash")}
        {user?.email ? (
          <span className="text-muted-foreground"> · {user.email}</span>
        ) : null}
      </p>
    </section>
  );
}
