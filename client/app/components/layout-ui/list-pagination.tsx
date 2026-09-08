import { Button } from "~/components/ui/button";
import { useI18n } from "~/hooks";

export type ListPaginationProps = {
  page: number;
  lastPage: number;
  hasNextPage: boolean;
  onPrevious: () => void;
  onNext: () => void;
  className?: string;
};

/** Previous / page-count / Next footer shared by every paginated list. */
export function ListPagination({
  page,
  lastPage,
  hasNextPage,
  onPrevious,
  onNext,
  className,
}: ListPaginationProps) {
  const { t } = useI18n();

  if (lastPage <= 1) return null;

  return (
    <div className={className ?? "mt-4 flex items-center gap-2"}>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={page <= 1}
        onClick={onPrevious}
      >
        {t("common.actions.previous")}
      </Button>
      <span className="text-xs text-muted-foreground">
        {t("common.pagination.page", { page, last: lastPage })}
      </span>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={!hasNextPage}
        onClick={onNext}
      >
        {t("common.actions.next")}
      </Button>
    </div>
  );
}
