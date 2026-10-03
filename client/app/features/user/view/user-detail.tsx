import { useEffect } from "react";
import { Ban, CheckCircle2, KeyRound, Pencil, UserRound } from "lucide-react";
import type { IUser } from "@payback-billing/contracts";
import { ApiKeysSection } from "~/features/api-key";
import { ProfileDetailsSection } from "~/features/profile";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { DetailField } from "~/components/layout-ui";
import { useI18n } from "~/hooks";
import { useMaybeOp, type QueryOpComponentProps } from "~/ops";

/**
 * Everything that belongs to a person: their details, their profile, their API
 * keys, and the three actions that act on the user row — edit, set a password,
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

  const user = data as IUser | null | undefined;

  const apiKeysOp = useMaybeOp(store, "listApiKeys");
  const createApiKey = useMaybeOp(store, "createApiKey");
  useEffect(() => {
    if (user?.id && apiKeysOp?.kind === "query" && apiKeysOp.allowed) {
      apiKeysOp.setParams({ userId: user.id, page: 1, limit: 50 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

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
        <ProfileDetailsSection
          store={store}
          userId={user.id}
          title={t("profile.title")}
        />
        {/* API keys are keyed on `userId`, so they live here rather than on the
            business page they used to sit on — and so does creating one.

            Shown only where the viewer may read them: a client's portal account
            is administered by roles without `API_KEYS`, so the section simply
            does not appear there. That is the permission doing the work — no
            level check of its own. */}
        {apiKeysOp?.kind === "query" && apiKeysOp.allowed ? (
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
                {t("businesses.detail.apiKeys")}
              </h2>
              {createApiKey?.kind === "mutation" && createApiKey.allowed ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => createApiKey.open({ userId: user.id })}
                >
                  <KeyRound className="size-3.5" />
                  {t("businesses.detail.createApiKey")}
                </Button>
              ) : null}
            </div>
            <ApiKeysSection store={store} title="" />
          </section>
        ) : null}
      </div>
    </div>
  );
}
