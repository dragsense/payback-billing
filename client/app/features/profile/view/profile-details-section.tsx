import type { IProfile } from "@payback-billing/contracts";
import { useEffect } from "react";
import { DetailField } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { useI18n } from "~/hooks";
import { useMaybeOp, useOp, type OpsStore } from "~/ops";

/**
 * A user's personal details on someone else's detail page, read through
 * `getUserProfile`. The host passes the user id; the edit button opens
 * `updateUserProfile`, and `setUserPassword` when the page picked it.
 */
export function ProfileDetailsSection({
  store,
  userId,
  title,
  id = "profile",
}: {
  store: OpsStore;
  userId?: string | null;
  title: string;
  /** Anchor id — detail navs scroll to it. */
  id?: string;
}) {
  const { t } = useI18n();
  const profileOp = useOp(store, "getUserProfile");
  const editProfile = useOp(store, "updateUserProfile");
  /**
   * `useMaybeOp`: a host that already offers a password action of its own — the
   * business detail page resets the owner's from its header — simply does not
   * pick this one, and the button stays out rather than appearing twice.
   */
  const setPassword = useMaybeOp(store, "setUserPassword");

  useEffect(() => {
    if (userId && profileOp.kind === "query") profileOp.setParams({ userId });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const profile =
    profileOp.kind === "query"
      ? (profileOp.data as IProfile | null | undefined)
      : undefined;

  const fields: Array<[string, string | null | undefined]> = [
    [t("profile.fields.phoneNumber"), profile?.phoneNumber],
    [t("profile.fields.address"), profile?.address],
    [t("profile.fields.city"), profile?.city],
    [t("profile.fields.state"), profile?.state],
    [t("profile.fields.zipCode"), profile?.zipCode],
    [t("profile.fields.country"), profile?.country],
  ];
  const hasAny = fields.some(([, value]) => Boolean(value));

  return (
    <section id={id} className="scroll-mt-20 space-y-2">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
          {title}
        </h2>
        <div className="flex gap-2">
          {editProfile.kind === "mutation" && editProfile.allowed && userId ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => editProfile.open({ userId })}
            >
              {t("common.actions.edit")}
            </Button>
          ) : null}
          {setPassword?.kind === "mutation" && setPassword.allowed && userId ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPassword.open({ userId })}
            >
              {t("profile.setPassword")}
            </Button>
          ) : null}
        </div>
      </div>
      {hasAny ? (
        <div className="grid gap-3 rounded-xl border border-border/70 bg-background p-4">
          {fields.map(([label, value]) => (
            <DetailField key={label} label={label} value={value} />
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{t("profile.empty")}</p>
      )}
    </section>
  );
}
