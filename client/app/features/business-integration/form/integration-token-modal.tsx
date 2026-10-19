import { useState, type FormEvent } from "react";
import {
  EIntegrationEnvironment,
  type IBusinessIntegration,
} from "@payback-billing/contracts";
import { Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";

/** Opened with the integration row and which of its two tokens to set. */
type TokenPayload = Partial<IBusinessIntegration> & {
  id: string;
  environment: EIntegrationEnvironment;
};

/**
 * Sets the live or the sandbox token of one integration — the only way a token
 * is saved; the integration form never carries one. Saving blank is refused,
 * "Remove" clears the token.
 */
export function IntegrationTokenModal(props: MutationOpComponentProps) {
  const { isOpen, payload } = props;
  const row = (payload ?? {}) as TokenPayload;
  if (!isOpen || !row.id) return null;
  return <TokenForm {...props} row={row} />;
}

function TokenForm({
  submit,
  close,
  isPending,
  isError,
  error,
  row,
}: MutationOpComponentProps & { row: TokenPayload }) {
  const { t } = useI18n();
  const [token, setToken] = useState("");
  const isSandbox = row.environment === EIntegrationEnvironment.SANDBOX;
  const hasToken = isSandbox ? row.hasTestToken : row.hasToken;

  const save = async (value: string | null) => {
    await submit({ id: row.id, environment: row.environment, token: value });
    close();
  };
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (token.trim()) void save(token.trim()).catch(() => {});
  };

  return (
    <Modal
      open
      title={t(
        isSandbox
          ? "businesses.integrate.tokens.sandboxTitle"
          : "businesses.integrate.tokens.productionTitle",
        { type: row.type ?? "" },
      )}
      description={t(
        isSandbox
          ? "businesses.integrate.tokens.sandboxDescription"
          : "businesses.integrate.tokens.productionDescription",
      )}
      onClose={close}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("businesses.integrate.tokens.failed")
          : null
      }
      footer={
        <>
          {hasToken ? (
            <Button
              type="button"
              variant="destructive"
              className="mr-auto"
              disabled={isPending}
              onClick={() => void save(null).catch(() => {})}
            >
              {t("businesses.integrate.tokens.remove")}
            </Button>
          ) : null}
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button
            type="submit"
            form="integration-token-form"
            disabled={isPending || !token.trim()}
          >
            {t("common.actions.save")}
          </Button>
        </>
      }
    >
      <form id="integration-token-form" className="grid gap-2" onSubmit={onSubmit}>
        <Label htmlFor="integration-token">{t("businesses.integrate.token")}</Label>
        <Input
          id="integration-token"
          type="password"
          autoComplete="off"
          autoFocus
          value={token}
          placeholder={
            hasToken ? t("businesses.integrate.tokens.replaceHint") : undefined
          }
          onChange={(event) => setToken(event.target.value)}
        />
      </form>
    </Modal>
  );
}
