import { useState, type FormEvent, type ReactNode } from "react";
import { KeyRound, Mail, ShieldCheck, Smartphone } from "lucide-react";
import {
  ETwoFactorMethod,
  type IOtpChallenge,
  type ITotpSetupResponse,
  type ITwoFactorStatus,
  type ITwoFactorUpdateResponse,
  type TTwoFactorLoginMethod,
} from "@payback-billing/contracts";
import { CardPanel } from "~/components/layout-ui";
import { Modal } from "~/components/layout-ui/modal";
import { CopyField, CredentialModal } from "~/components/credential-modal";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { useI18n } from "~/hooks";
import { useOp, type OpsStore } from "~/ops";
import { TwoFactorStatusBadges } from "./two-factor-status-badges";

/**
 * What the dialog is doing. Every change starts with the current password —
 * a session left open on someone's desk is not enough to change security.
 */
type Flow =
  | { kind: "totp"; step: "password" }
  | { kind: "totp"; step: "scan"; setup: ITotpSetupResponse }
  | { kind: "email"; step: "password" }
  | { kind: "email"; step: "code"; challenge: IOtpChallenge }
  | { kind: "disable"; method: TTwoFactorLoginMethod }
  | { kind: "recovery" };

/** Account page "Security" section — each method switched on and off on its own. */
export function TwoFactorSettingsCard({ store }: { store: OpsStore }) {
  const { t } = useI18n();
  const statusOp = useOp(store, "twoFactorStatus");
  const setupTotp = useOp(store, "setupTotp");
  const confirmTotp = useOp(store, "confirmTotp");
  const setupEmail = useOp(store, "setupEmailOtp");
  const confirmEmail = useOp(store, "confirmEmailOtp");
  const disable = useOp(store, "disableTwoFactor");
  const setPreferred = useOp(store, "setPreferredTwoFactor");
  const regenerate = useOp(store, "regenerateRecoveryCodes");
  const [flow, setFlow] = useState<Flow | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);

  if (
    statusOp.kind !== "query" ||
    setupTotp.kind !== "mutation" ||
    confirmTotp.kind !== "mutation" ||
    setupEmail.kind !== "mutation" ||
    confirmEmail.kind !== "mutation" ||
    disable.kind !== "mutation" ||
    setPreferred.kind !== "mutation" ||
    regenerate.kind !== "mutation"
  ) {
    return null;
  }

  const status = statusOp.data as ITwoFactorStatus | undefined;
  const anyOn = Boolean(status?.totpEnabled || status?.emailOtpEnabled);

  const close = () => {
    setFlow(null);
    setError(null);
  };

  /** Run a step; a failure stays in the dialog, a success moves it on. */
  const step = async <T,>(run: () => Promise<unknown>, next: (result: T) => void) => {
    setError(null);
    try {
      next((await run()) as T);
    } catch (stepError) {
      setError(stepError instanceof Error ? stepError.message : t("auth.security.failed"));
    }
  };

  const finishEnable = (result: ITwoFactorUpdateResponse) => {
    close();
    if (result.recoveryCodes?.length) setRecoveryCodes(result.recoveryCodes);
  };

  const pending =
    setupTotp.isPending ||
    confirmTotp.isPending ||
    setupEmail.isPending ||
    confirmEmail.isPending ||
    disable.isPending ||
    regenerate.isPending;

  const methodRow = (props: {
    icon: ReactNode;
    title: string;
    description: string;
    on: boolean;
    onEnable: () => void;
    onDisable: () => void;
  }) => (
    <div className="flex flex-col gap-3 rounded-md border p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex gap-3">
        <span className="mt-0.5 text-muted-foreground">{props.icon}</span>
        <div className="space-y-1">
          <p className="text-sm font-medium">
            {props.title}{" "}
            <span className={props.on ? "text-primary" : "text-muted-foreground"}>
              · {props.on ? t("auth.security.on") : t("auth.security.off")}
            </span>
          </p>
          <p className="text-sm text-muted-foreground">{props.description}</p>
        </div>
      </div>
      {props.on ? (
        <Button type="button" variant="outline" size="sm" onClick={props.onDisable}>
          {t("auth.security.turnOff")}
        </Button>
      ) : (
        <Button type="button" size="sm" onClick={props.onEnable}>
          {t("auth.security.turnOn")}
        </Button>
      )}
    </div>
  );

  return (
    <CardPanel
      title={t("auth.security.title")}
      description={t("auth.security.description")}
      loading={statusOp.isPending && !status}
      className="lg:col-span-2"
    >
      {status ? (
        <div className="space-y-4">
          <TwoFactorStatusBadges status={status} />

          {methodRow({
            icon: <Smartphone className="size-4" />,
            title: t("auth.security.app"),
            description: t("auth.security.appDescription"),
            on: status.totpEnabled,
            onEnable: () => setFlow({ kind: "totp", step: "password" }),
            onDisable: () => setFlow({ kind: "disable", method: ETwoFactorMethod.TOTP }),
          })}
          {methodRow({
            icon: <Mail className="size-4" />,
            title: t("auth.security.email"),
            description: t("auth.security.emailDescription"),
            on: status.emailOtpEnabled,
            onEnable: () => setFlow({ kind: "email", step: "password" }),
            onDisable: () => setFlow({ kind: "disable", method: ETwoFactorMethod.EMAIL }),
          })}

          {status.totpEnabled && status.emailOtpEnabled ? (
            <div className="space-y-2">
              <p className="text-sm font-medium">{t("auth.security.preferredTitle")}</p>
              <div className="flex flex-wrap gap-2">
                {[ETwoFactorMethod.TOTP, ETwoFactorMethod.EMAIL].map((method) => (
                  <Button
                    key={method}
                    type="button"
                    size="sm"
                    variant={status.preferredMethod === method ? "default" : "outline"}
                    disabled={setPreferred.isPending}
                    onClick={() => void setPreferred.run({ method }).catch(() => {})}
                  >
                    {method === ETwoFactorMethod.TOTP
                      ? t("auth.security.app")
                      : t("auth.security.email")}
                  </Button>
                ))}
              </div>
            </div>
          ) : null}

          {anyOn ? (
            <div className="flex flex-col gap-3 rounded-md border p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex gap-3">
                <KeyRound className="mt-0.5 size-4 text-muted-foreground" />
                <div className="space-y-1">
                  <p className="text-sm font-medium">{t("auth.security.recoveryTitle")}</p>
                  <p className="text-sm text-muted-foreground">
                    {t("auth.security.recoveryRemaining", {
                      count: status.recoveryCodesRemaining,
                    })}
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setFlow({ kind: "recovery" })}
              >
                {t("auth.security.regenerate")}
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}

      {flow ? (
        <Modal
          open
          title={flowTitle(flow, t)}
          description={flowDescription(flow, t)}
          onClose={close}
          error={error}
        >
          {flow.kind === "totp" && flow.step === "scan" ? (
            <CodeForm
              key="totp-code"
              label={t("auth.security.appCode")}
              submitLabel={t("auth.security.confirm")}
              pending={pending}
              onSubmit={(code) =>
                step<ITwoFactorUpdateResponse>(() => confirmTotp.run({ code }), finishEnable)
              }
            >
              <div className="flex flex-col items-center gap-3">
                <img
                  src={flow.setup.qrCodeDataUrl}
                  alt={t("auth.security.qrAlt")}
                  className="size-48 rounded-md border bg-white p-2"
                />
                <p className="text-center text-xs text-muted-foreground">
                  {t("auth.security.manualEntry")}
                </p>
                <div className="w-full">
                  <CopyField label={t("auth.security.secret")} value={flow.setup.secret} mono />
                </div>
              </div>
            </CodeForm>
          ) : flow.kind === "email" && flow.step === "code" ? (
            <CodeForm
              key="email-code"
              label={t("auth.twoFactor.code")}
              submitLabel={t("auth.security.confirm")}
              pending={pending}
              onSubmit={(code) =>
                step<ITwoFactorUpdateResponse>(
                  () => confirmEmail.run({ challengeId: flow.challenge.challengeId, code }),
                  finishEnable,
                )
              }
            />
          ) : (
            <PasswordForm
              pending={pending}
              submitLabel={
                flow.kind === "disable"
                  ? t("auth.security.turnOff")
                  : t("common.actions.next")
              }
              destructive={flow.kind === "disable"}
              onSubmit={(currentPassword) => {
                if (flow.kind === "totp") {
                  return step<ITotpSetupResponse>(
                    () => setupTotp.run({ currentPassword }),
                    (setup) => setFlow({ kind: "totp", step: "scan", setup }),
                  );
                }
                if (flow.kind === "email") {
                  return step<IOtpChallenge>(
                    () => setupEmail.run({ currentPassword }),
                    (challenge) => setFlow({ kind: "email", step: "code", challenge }),
                  );
                }
                if (flow.kind === "disable") {
                  return step(
                    () => disable.run({ method: flow.method, currentPassword }),
                    close,
                  );
                }
                return step<ITwoFactorUpdateResponse>(
                  () => regenerate.run({ currentPassword }),
                  finishEnable,
                );
              }}
            />
          )}
        </Modal>
      ) : null}

      <CredentialModal
        open={Boolean(recoveryCodes)}
        onClose={() => setRecoveryCodes(null)}
        title={
          <span className="inline-flex items-center gap-2">
            <ShieldCheck className="size-4" />
            {t("auth.security.recoveryTitle")}
          </span>
        }
        description={t("auth.security.recoveryDescription")}
        notice={t("auth.security.recoveryNotice")}
        entries={(recoveryCodes ?? []).map((code, index) => ({
          id: `code-${index}`,
          label: `#${index + 1}`,
          value: code,
          mono: true,
        }))}
      />
    </CardPanel>
  );
}

type Translate = ReturnType<typeof useI18n>["t"];

function flowTitle(flow: Flow, t: Translate): string {
  switch (flow.kind) {
    case "totp":
      return t("auth.security.setupApp");
    case "email":
      return t("auth.security.setupEmail");
    case "disable":
      return flow.method === ETwoFactorMethod.TOTP
        ? t("auth.security.disableApp")
        : t("auth.security.disableEmail");
    case "recovery":
      return t("auth.security.regenerate");
  }
}

function flowDescription(flow: Flow, t: Translate): string {
  if (flow.kind === "totp" && flow.step === "scan") return t("auth.security.scanHint");
  if (flow.kind === "email" && flow.step === "code") return t("auth.security.emailCodeHint");
  return t("auth.security.passwordHint");
}

function PasswordForm({
  pending,
  submitLabel,
  destructive,
  onSubmit,
}: {
  pending: boolean;
  submitLabel: string;
  destructive?: boolean;
  onSubmit: (password: string) => Promise<void>;
}) {
  const { t } = useI18n();
  const [password, setPassword] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (password) void onSubmit(password);
  };
  return (
    <form className="grid gap-4" onSubmit={submit}>
      <div className="grid gap-2">
        <Label htmlFor="security-password">{t("account.password.current")}</Label>
        <Input
          id="security-password"
          type="password"
          autoComplete="current-password"
          autoFocus
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>
      <Button
        type="submit"
        variant={destructive ? "destructive" : "default"}
        disabled={pending || !password}
      >
        {submitLabel}
      </Button>
    </form>
  );
}

function CodeForm({
  label,
  submitLabel,
  pending,
  onSubmit,
  children,
}: {
  label: string;
  submitLabel: string;
  pending: boolean;
  onSubmit: (code: string) => Promise<void>;
  children?: ReactNode;
}) {
  const [code, setCode] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (code.length === 6) void onSubmit(code);
  };
  return (
    <form className="grid gap-4" onSubmit={submit}>
      {children}
      <div className="grid gap-2">
        <Label htmlFor="security-code">{label}</Label>
        <Input
          id="security-code"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          maxLength={6}
          placeholder="123456"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
        />
      </div>
      <Button type="submit" disabled={pending || code.length !== 6}>
        {submitLabel}
      </Button>
    </form>
  );
}
