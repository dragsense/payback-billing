/**
 * App-wide layout UI (not feature/domain UI).
 *
 * Shell chrome lives in `~/layouts`. Import from here for shared surfaces.
 */
export { ThemeToggle } from "./theme-toggle";
export { LanguageToggle } from "./language-toggle";

export {
  Modal,
  ModalDialog,
  ModalSheet,
  ModalSurface,
  MODAL_LARGE_CLASS,
  type ModalDialogProps,
  type ModalSheetProps,
  type ModalSurfaceProps,
} from "./modal";

export {
  EnvironmentBanner,
  ENV_BANNER_OFFSET_CLASS,
  ENV_BANNER_HEIGHT_PX,
} from "./environment-banner";

export {
  Confirm,
  ConfirmCard,
  ConfirmInline,
  type ConfirmCardProps,
  type ConfirmInlineProps,
  type ConfirmTone,
} from "./confirm";

export {
  SurfaceCard,
  CardPanel,
  CardRow,
  StatCard,
  type CardPanelProps,
  type CardRowProps,
  type StatCardProps,
  type StatCardTone,
} from "./card";

export {
  Combobox,
  type ComboboxAction,
  type ComboboxOption,
  type ComboboxProps,
} from "./combobox";

export { AppLoader, type AppLoaderProps } from "./loader";
export { BrandLogo, useBrandName, type BrandLogoProps } from "./brand-logo";

export { ListPagination, type ListPaginationProps } from "./list-pagination";
export { ListStats, type ListStatsProps } from "./list-stats";
export { Money, type MoneyProps } from "./money";

export { AppErrorScreen, type AppErrorScreenProps } from "./error";

export { DetailStat, type DetailStatProps } from "./detail-stat";

export {
  DetailField,
  DetailBoolean,
  type DetailFieldProps,
  type DetailBooleanProps,
} from "./detail-field";

export {
  DataTable,
  AppTable,
  TableShell,
  TableMessageRow,
  TableSkeletonRows,
  TABLE_ALIGN_CLASS,
  type DataTableProps,
  type TableShellProps,
  type TableMessageRowProps,
  type TableSkeletonRowsProps,
  type TableColumnAlign,
  type TableColumnDef,
  type TableColumnMeta,
  type TableStateProps,
} from "./table";

export {
  TextSkeleton,
  CardSkeleton,
  ListSkeleton,
  TableSkeleton,
  FormSkeleton,
  DetailSkeleton,
  StatSkeleton,
  PageSkeleton,
  type TextSkeletonProps,
  type CardSkeletonProps,
  type ListSkeletonProps,
  type TableSkeletonProps,
  type FormSkeletonProps,
  type DetailSkeletonProps,
  type StatSkeletonProps,
  type PageSkeletonProps,
} from "./skeleton";

export { EmptyState, type EmptyStateProps } from "./empty-state";

export {
  HistoryTimeline,
  type HistoryEntry,
  type HistoryTimelineProps,
  Timeline,
  TimelineItem,
  toneForStatus,
  type TimelineItemProps,
  type TimelineProps,
  type TimelineTone,
  type TimelineVariant,
} from "./timeline";

export { AppToaster, Toaster, notify, type AppToasterProps } from "./toast";
export {
  CelebrationStrip,
  celebrate,
  type CelebrationOptions,
} from "./celebration";
export { TrashToggle } from "./trash-toggle";
export { RestoreRowButton } from "./restore-row-button";
export { DeleteRowButton, type RowActionProps } from "./delete-row-button";
export { EditRowButton, type EditRowButtonProps } from "./edit-row-button";
export { SupportContact, type SupportContactProps } from "./support-contact";
