import { Ban, CheckCircle2, KeyRound, Pencil, UserRound } from "lucide-react";
import type { ITwoFactorStatus, IUser } from "@payback-billing/contracts";
import { OperatorTwoFactorControls } from "~/features/auth";
import { ProfileDetailsSection } from "~/features/profile";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { DetailField } from "~/components/layout-ui";
import { useI18n } from "~/hooks";
import { useMaybeOp, type QueryOpComponentProps } from "~/ops";

/**
 * Everything that belongs to a person: their details, their profile, and the
 * three actions that act on the user row — edit, set a password,
 * and block or restore the login.
 *
 * All of it keys on `userId`. Nothing here is business-scoped, which is why the
 * same page serves a business's owner and a client's portal account.
 */
export function UserDetail({
  data,
  isPending,
  isError,
  error,
  store,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const editUser = useMaybeOp(store, "updateUser");
  const setPassword = useMaybeOp(store, "setUserPassword");
  const twoFactorOp = useMaybeOp(store, "getUserTwoFactor");
  const setTwoFactor = useMaybeOp(store, "setUserTwoFactor");

  const user = data as IUser | null | undefined;

  if (isPending && !user) {
    return (
      <p className="text-sm text-muted-foreground">{t("users.detail.loading")}</p>
    );
  }
  if (isError) {
    return (
      <p className="text-sm text-destructive">
        {error instanceof Error ? error.message : t("users.detail.loadFailed")}
      </p>
    );
  }
  if (!user) {
    return (
      <p className="text-sm text-muted-foreground">
        {t("users.detail.notFound")}
      </p>
    );
  }

  const name =
    [user.firstName, user.lastName].filter(Boolean).join(" ") || user.email;
  const active = user.isActive !== false;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(16rem,20rem)_minmax(0,1fr)]">
      <aside className="space-y-4 self-start rounded-xl border border-border/70 bg-muted/20 p-4 lg:sticky lg:top-4">
        <div className="flex items-center gap-3">
          <div className="flex size-12 items-center justify-center rounded-full bg-primary/10">
            <UserRound className="size-6 text-primary" />
          </div>
          <div className="min-w-0">
            <p className="truncate font-medium">{name}</p>
            <p className="truncate text-xs text-muted-foreground">
              {user.email}
            </p>
          </div>
        </div>

        <Badge variant={active ? "secondary" : "destructive"} className="w-fit">
          {t(active ? "common.status.active" : "common.status.inactive")}
        </Badge>

        <div className="grid gap-2">
          {editUser?.kind === "mutation" && editUser.allowed ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => editUser.open({ user })}
            >
              <Pencil className="size-4" />
              {t("users.edit.submit")}
            </Button>
          ) : null}

          {setPassword?.kind === "mutation" && setPassword.allowed ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPassword.open({ userId: user.id })}
            >
              <KeyRound className="size-4" />
              {t("profile.setPassword")}
            </Button>
          ) : null}

          {/* Blocking the login is an edit of the user row, so it runs through
              the same op rather than a route of its own. */}
          {editUser?.kind === "mutation" && editUser.allowed ? (
            <Button
              type="button"
              variant={active ? "destructive" : "default"}
              size="sm"
              disabled={editUser.isPending}
              onClick={() =>
                void editUser
                  .run({ id: user.id, isActive: !active })
                  .catch(() => {})
              }
            >
              {active ? (
                <Ban className="size-4" />
              ) : (
                <CheckCircle2 className="size-4" />
              )}
              {t(active ? "users.detail.deactivate" : "users.detail.activate")}
            </Button>
          ) : null}
        </div>

        <div className="grid gap-3 border-t border-border/60 pt-4">
          <DetailField
            label={t("users.fields.firstName")}
            value={user.firstName}
          />
          <DetailField
            label={t("users.fields.lastName")}
            value={user.lastName}
          />
          <DetailField label={t("users.fields.email")} value={user.email} />
        </div>
      </aside>

      <div className="min-w-0 space-y-6">
        {/* Operators only (platform owner, a business's admin for its users). */}
        {twoFactorOp?.kind === "query" &&
        twoFactorOp.allowed &&
        twoFactorOp.data ? (
          <section className="rounded-xl border border-border/70 p-4">
            <OperatorTwoFactorControls
              status={twoFactorOp.data as ITwoFactorStatus}
              canEdit={
                setTwoFactor?.kind === "mutation" && setTwoFactor.allowed
              }
              pending={
                setTwoFactor?.kind === "mutation" && setTwoFactor.isPending
              }
              onChange={(change) =>
                setTwoFactor?.kind === "mutation"
                  ? setTwoFactor.run({ id: user.id, ...change })
                  : Promise.resolve()
              }
            />
          </section>
        ) : null}
        <ProfileDetailsSection
          store={store}
          userId={user.id}
          title={t("profile.title")}
        />
      </div>
    </div>
  );
}
