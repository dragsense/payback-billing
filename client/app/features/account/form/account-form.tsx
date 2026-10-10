import {
  EUserGender,
  updateUserSchema,
  type IAuthUser,
  type TUpdateUserData,
} from "@payback-billing/contracts";
import { CardPanel } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { SchemaForm } from "~/components/form-ui";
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

  return (
    <CardPanel
      title={t("account.profile.title")}
      description={t("account.profile.description")}
    >
      {loading ? (
        <p className="text-sm text-muted-foreground">{t("account.loading")}</p>
      ) : null}
      {profile ? (
        <SchemaForm
          key={`${profile.id}:${profile.firstName}:${profile.lastName}:${profile.email}:${profile.gender}:${profile.dateOfBirth}`}
          schema={updateUserSchema}
          defaultValues={{
            firstName: profile.firstName,
            lastName: profile.lastName,
            email: profile.email,
            gender: profile.gender ?? undefined,
            dateOfBirth: profile.dateOfBirth
              ? new Date(profile.dateOfBirth)
              : undefined,
          }}
          fieldConfig={{
            firstName: {
              label: t("account.profile.firstName"),
            },
            lastName: {
              label: t("account.profile.lastName"),
            },
            email: {
              label: t("account.profile.email"),
            },
            gender: {
              label: t("account.profile.gender"),
              options: Object.values(EUserGender).map((value) => ({
                label: t(`account.profile.genderOptions.${value}`),
                value,
              })),
            },
            dateOfBirth: {
              label: t("account.profile.dateOfBirth"),
            },
          }}
          onSubmit={async (values) => {
            await submit(values as TUpdateUserData);
          }}
          className="grid gap-4"
        >
          {({ fields, isSubmitting }) => (
            <>
              <div className="grid gap-2 sm:grid-cols-2">
                {fields.firstName}
                {fields.lastName}
              </div>
              {fields.email}
              <div className="grid gap-2 sm:grid-cols-2">
                {fields.gender}
                {fields.dateOfBirth}
              </div>
              {isError ? (
                <p className="text-sm text-destructive">
                  {error instanceof Error
                    ? error.message
                    : t("account.profile.failed")}
                </p>
              ) : null}
              <Button
                type="submit"
                disabled={isPending || isSubmitting}
                className="w-fit"
              >
                {isPending || isSubmitting
                  ? t("account.profile.submitting")
                  : t("account.profile.submit")}
              </Button>
            </>
          )}
        </SchemaForm>
      ) : null}
    </CardPanel>
  );
}
