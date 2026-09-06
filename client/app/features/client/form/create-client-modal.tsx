import { useState } from "react";
import type { TCreateClientData, TCreateClientResponse } from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";
import { ClientCredentialModal } from "./client-credential-modal";

export function CreateClientModal({
  isOpen,
  isError,
  error,
  close,
  submit,
  isPending,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [credentials, setCredentials] = useState<{
    email: string;
    password: string;
  } | null>(null);

  const resetForm = () => {
    setEmail("");
    setFirstName("");
    setLastName("");
  };

  if (!isOpen && !credentials) return null;

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const body: TCreateClientData = {
      user: {
        email: email.trim(),
        firstName: firstName.trim(),
        lastName: lastName.trim(),
      },
    };

    const result = (await submit(body)) as TCreateClientResponse;
    close();
    setCredentials({
      email: result.credentials.email,
      password: result.credentials.password,
    });
    resetForm();
  };

  return (
    <>
      {isOpen ? (
        <Modal
          title={t("clients.create.title")}
          description={t("clients.create.description")}
          onClose={close}
          className={MODAL_LARGE_CLASS}
          error={
            isError
              ? error instanceof Error
                ? error.message
                : t("clients.create.failed")
              : null
          }
          footer={
            <>
              <Button type="button" variant="outline" onClick={close}>
                {t("common.actions.cancel")}
              </Button>
              <Button
                type="submit"
                form="create-client-form"
                disabled={isPending}
              >
                {isPending
                  ? t("clients.create.submitting")
                  : t("clients.create.submit")}
              </Button>
            </>
          }
        >
          <form
            id="create-client-form"
            className="grid gap-4"
            onSubmit={(e) => void onSubmit(e)}
          >
            <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
              <div className="grid gap-2">
                <Label htmlFor="client-first">
                  {t("clients.fields.firstName")}
                </Label>
                <Input
                  id="client-first"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="client-last">
                  {t("clients.fields.lastName")}
                </Label>
                <Input
                  id="client-last"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="client-email">{t("clients.fields.email")}</Label>
              <Input
                id="client-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          </form>
        </Modal>
      ) : null}

      {credentials ? (
        <ClientCredentialModal
          open
          email={credentials.email}
          password={credentials.password}
          onClose={() => setCredentials(null)}
        />
      ) : null}
    </>
  );
}
