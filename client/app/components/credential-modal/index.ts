/**
 * Global credential dialog.
 *
 * Lives at the component level rather than in a feature — businesses,
 * clients, staff and API keys all reveal generated credentials the same way.
 * It is not a layout-ui primitive either: it composes `Modal` from layout-ui
 * and adds credential-specific behaviour (masking, per-field and bulk copy).
 */
export {
  CredentialModal,
  type CredentialModalProps,
  type CredentialEntry,
} from "./credential-modal";
export { CopyField, type CopyFieldProps } from "./copy-field";
