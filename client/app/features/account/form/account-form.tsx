import { useEffect, useState } from "react";
import type { IAuthUser, TUpdateMeData } from "@payback-billing/contracts";
import { CardPanel } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { useI18n } from "~/hooks";
import { useOp, type MutationOpComponentProps } from "~/ops";

export function AccountForm({
  submit,
  isPending,
  isError,
  error,
  store,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const myProfile = useOp(store, "myProfile");
  const profile =
    myProfile.kind === "query"
      ? (myProfile.data as IAuthUser | undefined)
      : undefined;
  const loading = myProfile.kind === "query" && myProfile.isPending && !profile;

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");

  useEffect(() => {
    if (!profile) return;
    setFirstName(profile.firstName);
    setLastName(profile.lastName);
    setEmail(profile.email);
  }, [profile?.id, profile?.firstName, profile?.lastName, profile?.email]);

  return (
    <CardPanel
      title={t("account.profile.title")}
      description={t("account.profile.description")}
    >
      {loading ? (
        <p className="text-sm text-muted-foreground">{t("account.loading")}</p>
      ) : null}
      {profile ? (
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            void submit({
              firstName: firstName.trim(),
              lastName: lastName.trim(),
              email: email.trim(),
            } satisfies TUpdateMeData);
          }}
        >
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="account-first">
                {t("account.profile.firstName")}
              </Label>
              <Input
                id="account-first"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="account-last">
                {t("account.profile.lastName")}
              </Label>
              <Input
                id="account-last"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="account-email">{t("account.profile.email")}</Label>
            <Input
              id="account-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          {isError ? (
            <p className="text-sm text-destructive">
              {error instanceof Error
                ? error.message
                : t("account.profile.failed")}
            </p>
          ) : null}
          <Button type="submit" disabled={isPending} className="w-fit">
            {isPending
              ? t("account.profile.submitting")
              : t("account.profile.submit")}
          </Button>
        </form>
      ) : null}
    </CardPanel>
  );
}
