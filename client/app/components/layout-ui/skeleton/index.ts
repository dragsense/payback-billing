/**
 * Loading placeholders, one per UI shape.
 *
 * Use them either way:
 * - inside a layout-ui component, via its `loading` prop (`CardPanel`,
 *   `DataTable` render their own);
 * - directly in a feature, when the condition lives there.
 */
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
} from "./skeletons";
