import type { IAuthUser, IUser } from "@payback-billing/contracts";
import { ArrowUpRight, Pencil } from "lucide-react";
import { useEffect } from "react";
import { Link } from "react-router";
import { APP_ROUTES, ROUTE_ACCESS } from "~/config/routes.config";
import { useSession } from "~/features/auth";
import { useLevelRoute } from "~/lib/level-route";
import { Button } from "~/components/ui/button";
import { useI18n } from "~/hooks";
import { useMaybeOp, type OpsStore } from "~/ops";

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
  onEdit,
}: {
  store: OpsStore;
  userId?: string | null;
  title: string;
  /** Opens the user's own edit form; omitted where editing is not allowed. */
  onEdit?: (user: IUser) => void;
  fallback?: Pick<IAuthUser, "firstName" | "lastName" | "email"> | null;
  /** Anchor id — detail navs scroll to it. */
  id?: string;
}) {
  const { t } = useI18n();
  const toRoute = useLevelRoute();
  // `useMaybeOp`: a page that did not pick `getUser` shows the fallback
  // instead of crashing.
  const userOp = useMaybeOp(store, "getUser");

  useEffect(() => {
    if (userId && userOp?.kind === "query") userOp.setParams({ id: userId });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const loaded =
    userOp?.kind === "query"
      ? (userOp.data as IUser | null | undefined)
      : undefined;
  const user = loaded ?? fallback;

  const name = user
    ? `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim()
    : null;

  return (
    <section id={id} className="scroll-mt-20 space-y-2">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
          {title}
        </h2>
        {/* Only once the full row is loaded — the fallback is the trimmed
            session shape and has nothing to fill the form with. */}
        <div className="flex items-center gap-2">
          {/* Only for those who may read users — the user page is theirs. */}
          {userId && userOp?.allowed ? (
            <Button asChild variant="ghost" size="sm">
              <Link
                to={toRoute(APP_ROUTES.USER_DETAIL).replace(":id", userId)}
              >
                {t("users.detail.open")}
                <ArrowUpRight className="size-3.5" />
              </Link>
            </Button>
          ) : null}
          {loaded && onEdit ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onEdit(loaded)}
            >
              <Pencil className="size-3.5" />
              {t("common.actions.edit")}
            </Button>
          ) : null}
        </div>
      </div>
      <p className="text-sm break-words">
        {name || t("common.status.dash")}
        {user?.email ? (
          <span className="text-muted-foreground"> · {user.email}</span>
        ) : null}
      </p>
    </section>
  );
}
