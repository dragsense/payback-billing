import { useMemo, useState, type ReactNode } from "react";
import { CheckIcon, CopyIcon } from "lucide-react";
import { Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { useI18n } from "~/hooks";
import { CopyField } from "./copy-field";

export type CredentialEntry = {
  /** Stable key. Defaults to `label`. */
  id?: string;
  label: string;
  value: string;
  /** Mask behind a reveal toggle (passwords, secrets). */
  secret?: boolean;
  /** Monospace face (keys, ids, URLs). */
  mono?: boolean;
  /** Leave this entry out of "copy all". */
  excludeFromCopyAll?: boolean;
};

export type CredentialModalProps = {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: string;
  /** The credentials to show, in display order. */
  entries: CredentialEntry[];
  /** Warning shown above the fields (e.g. "shown only once"). */
  notice?: ReactNode;
  /** Extra content under the fields. */
  children?: ReactNode;
  /** Extra footer buttons (share, open, …), placed before Close. */
  actions?: ReactNode;
  /** Hide the "copy all" button. */
  hideCopyAll?: boolean;
  copyAllLabel?: string;
  closeLabel?: string;
};

/**
 * Generic "here are the credentials" dialog — shown once after an account,
 * key or secret is generated.
 *
 * App-level, not feature-level: businesses, clients, staff and API keys all
 * render this with different entries. It builds on `Modal` from layout-ui,
 * so it inherits the app's dialog surface.
 *
 * @example
 * <CredentialModal
 *   open={open}
 *   onClose={close}
 *   title={t("businesses.credentials.title")}
 *   notice={t("businesses.credentials.notice")}
 *   entries={[
 *     { label: t("businesses.credentials.email"), value: email },
 *     { label: t("businesses.credentials.password"), value: password, secret: true },
 *     { label: t("businesses.credentials.loginUrl"), value: loginUrl, mono: true },
 *   ]}
 * />
 */
export function CredentialModal({
  open,
  onClose,
  title,
  description,
  entries,
  notice,
  children,
  actions,
  hideCopyAll = false,
  copyAllLabel,
  closeLabel,
}: CredentialModalProps) {
  const { t } = useI18n();
  const [copiedAll, setCopiedAll] = useState(false);

  const credentialsText = useMemo(
    () =>
      entries
        .filter((entry) => !entry.excludeFromCopyAll)
        .map((entry) => `${entry.label}: ${entry.value}`)
        .join("\n"),
    [entries],
  );

  const copyAll = async () => {
    try {
      await navigator.clipboard.writeText(credentialsText);
      setCopiedAll(true);
      window.setTimeout(() => setCopiedAll(false), 2000);
    } catch {
      /* clipboard unavailable — nothing to recover */
    }
  };

  if (!open) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      footer={
        <>
          {hideCopyAll ? null : (
            <Button type="button" variant="outline" onClick={copyAll}>
              {copiedAll ? (
                <CheckIcon className="size-4" />
              ) : (
                <CopyIcon className="size-4" />
              )}
              {copyAllLabel ??
                (copiedAll
                  ? t("common.actions.copied")
                  : t("common.actions.copyAll"))}
            </Button>
          )}
          {actions}
          <Button type="button" onClick={onClose}>
            {closeLabel ?? t("common.actions.close")}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {notice ? (
          <p className="rounded-lg border border-border/60 bg-muted/40 p-3 text-sm text-muted-foreground">
            {notice}
          </p>
        ) : null}

        <div className="space-y-3">
          {entries.map((entry) => (
            <CopyField
              key={entry.id ?? entry.label}
              label={entry.label}
              value={entry.value}
              secret={entry.secret}
              mono={entry.mono}
              // One "copy all" button in the footer; per-field copy only when it is hidden.
              copyable={hideCopyAll}
            />
          ))}
        </div>

        {children}
      </div>
    </Modal>
  );
}
