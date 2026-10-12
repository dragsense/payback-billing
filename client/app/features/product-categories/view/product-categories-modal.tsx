import type {
  IPaginatedResponse,
  IProductCategory,
} from "@payback-billing/contracts";
import { Pencil, Plus } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { DeleteRowButton, ListPagination } from "~/components/layout-ui";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { useDebouncedValue, useI18n } from "~/hooks";
import { useOp, type OpsStore } from "~/ops";

/** The row being typed into: a new one, or one being changed. */
type Draft = { id: string | null; name: string; description: string };

/**
 * Product categories, managed from the products page in one dialog: the list
 * with its search and paging, and — in place, with no second dialog — a name
 * and description to add a category or change one. Each row can be edited or
 * deleted where it stands.
 */
export function ProductCategoriesModal({
  store,
  open,
  onClose,
}: {
  store: OpsStore;
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const list = useOp(store, "listProductCategories");
  const create = useOp(store, "createProductCategory");
  const update = useOp(store, "updateProductCategory");
  const remove = useOp(store, "deleteProductCategory");

  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const debounced = useDebouncedValue(search, 250);

  useEffect(() => {
    if (list.kind === "query") list.setParams({ search: debounced, page: 1 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  useEffect(() => {
    if (!open) {
      setDraft(null);
      setError(null);
      setSearch("");
    }
  }, [open]);

  if (
    !open ||
    list.kind !== "query" ||
    create.kind !== "mutation" ||
    update.kind !== "mutation"
  ) {
    return null;
  }

  const page = list.data as IPaginatedResponse<IProductCategory> | undefined;
  const rows = page?.data ?? [];
  const saving = create.isPending || update.isPending;

  const save = (event: FormEvent) => {
    event.preventDefault();
    if (!draft || !draft.name.trim()) return;
    setError(null);
    const body = { name: draft.name.trim(), description: draft.description.trim() };
    void (draft.id ? update.run({ id: draft.id, ...body }) : create.run(body))
      .then(() => setDraft(null))
      .catch((cause: unknown) =>
        setError(
          cause instanceof Error ? cause.message : t("productCategories.saveFailed"),
        ),
      );
  };

  /** The name and description, with Save — the same for a new row and an edit. */
  const form = draft ? (
    <form
      onSubmit={save}
      className="grid gap-3 rounded-xl border border-border/70 bg-muted/30 p-3 sm:grid-cols-[1fr_1.5fr_auto] sm:items-end"
    >
      <div className="space-y-1.5">
        <Label htmlFor="category-name">{t("productCategories.fields.name")}</Label>
        <Input
          id="category-name"
          value={draft.name}
          maxLength={100}
          required
          autoFocus
          onChange={(event) => setDraft({ ...draft, name: event.target.value })}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="category-description">
          {t("productCategories.fields.description")}
        </Label>
        <Input
          id="category-description"
          value={draft.description}
          maxLength={1000}
          onChange={(event) =>
            setDraft({ ...draft, description: event.target.value })
          }
        />
      </div>
      <div className="flex gap-2">
        <Button type="submit" disabled={saving || !draft.name.trim()}>
          {saving ? t("productCategories.saving") : t("common.actions.save")}
        </Button>
        <Button type="button" variant="outline" onClick={() => setDraft(null)}>
          {t("common.actions.cancel")}
        </Button>
      </div>
      {draft.id ? (
        <p className="text-xs text-muted-foreground sm:col-span-3">
          {t("productCategories.renameHint")}
        </p>
      ) : null}
    </form>
  ) : null;

  return (
    <Modal
      open={open}
      title={t("productCategories.title")}
      description={t("productCategories.description")}
      onClose={onClose}
      className={MODAL_LARGE_CLASS}
      error={error}
      footer={
        <Button type="button" variant="outline" onClick={onClose}>
          {t("common.actions.close")}
        </Button>
      }
    >
      <div className="grid gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <Input
            aria-label={t("productCategories.search")}
            placeholder={t("productCategories.search")}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="max-w-xs"
          />
          {create.allowed && !draft ? (
            <Button
              type="button"
              className="ml-auto"
              onClick={() => {
                setError(null);
                setDraft({ id: null, name: "", description: "" });
              }}
            >
              <Plus className="size-4" />
              {t("productCategories.new")}
            </Button>
          ) : null}
        </div>

        {draft && !draft.id ? form : null}

        <ul className="divide-y divide-border/60 rounded-xl border border-border/70">
          {rows.map((row) =>
            draft?.id === row.id ? (
              <li key={row.id} className="p-2">
                {form}
              </li>
            ) : (
              <li
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-3 px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{row.name}</p>
                  {row.description ? (
                    <p className="truncate text-xs text-muted-foreground">
                      {row.description}
                    </p>
                  ) : null}
                </div>
                <div className="flex shrink-0 gap-2">
                  {update.allowed ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setError(null);
                        setDraft({
                          id: row.id,
                          name: row.name,
                          description: row.description ?? "",
                        });
                      }}
                    >
                      <Pencil className="size-3.5" />
                      {t("common.actions.edit")}
                    </Button>
                  ) : null}
                  <DeleteRowButton op={remove} id={row.id} />
                </div>
              </li>
            ),
          )}
          {rows.length === 0 ? (
            <li className="px-3 py-6 text-center text-sm text-muted-foreground">
              {list.isPending
                ? t("productCategories.loading")
                : t("productCategories.empty")}
            </li>
          ) : null}
        </ul>

        {page ? (
          <ListPagination
            page={page.page}
            lastPage={page.lastPage}
            hasNextPage={page.hasNextPage}
            onPrevious={() =>
              list.setParams({ page: Math.max(1, Number(list.params.page ?? 1) - 1) })
            }
            onNext={() =>
              list.setParams({ page: Number(list.params.page ?? 1) + 1 })
            }
          />
        ) : null}
      </div>
    </Modal>
  );
}
