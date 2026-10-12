import * as React from "react";
import { Check, ChevronRight, ChevronsUpDown, Search } from "lucide-react";
import { cn } from "~/lib/utils";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "~/components/ui/popover";

export type ComboboxOption = {
  value: string;
  label: string;
  /** Second line — an email, an NTN, whatever disambiguates two same-named rows. */
  description?: string;
};

/**
 * A command in the list rather than a value to pick — "Create new user", "Manage
 * these…", anything that opens something instead of selecting.
 *
 * Actions are not filtered by the search, because their point is to be reachable
 * exactly when nothing matched what you typed. What you typed is handed to
 * `onSelect` so a create action can seed its form with it.
 */
export type ComboboxAction = {
  /** Stable key; also what `onSelect` is keyed by for the caller's own logic. */
  id: string;
  label: string;
  description?: string;
  /**
   * The row's icon. Defaults to a neutral chevron, because an action is not
   * necessarily a "create" — pass the fitting one, or `null` for none.
   */
  icon?: React.ReactNode | null;
  /** Where it sits relative to the options. Defaults to "top". */
  placement?: "top" | "bottom";
  /** Receives the current search text, trimmed. */
  onSelect: (search: string) => void;
  /** Keep the popover open after it runs — for an action that filters in place. */
  keepOpen?: boolean;
  /** Hidden while this returns false; receives the trimmed search text. */
  visible?: (search: string) => boolean;
};

export type ComboboxProps = {
  options: ComboboxOption[];
  value?: string | null;
  onChange: (value: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  disabled?: boolean;
  invalid?: boolean;
  id?: string;
  className?: string;
  /**
   * Hand search back to the owner instead of filtering in place — for pickers
   * whose options come from a paginated endpoint. Local filtering is skipped
   * when this is set, since the server has already done it.
   */
  onSearchChange?: (search: string) => void;
  loading?: boolean;
  /**
   * Commands shown alongside the options — see `ComboboxAction`. Use this for a
   * "Create new …" entry that should always be reachable; it is pinned above the
   * list by default and survives searching.
   */
  actions?: ComboboxAction[];
};

/**
 * Searchable single-select on Popover + Input — no `cmdk` dependency.
 *
 * Two modes: static `options` (filtered here as you type) or remote search via
 * `onSearchChange`, where the owner refetches and passes new `options` down.
 */
export function Combobox({
  options,
  value,
  onChange,
  onBlur,
  placeholder = "Select…",
  searchPlaceholder = "Search…",
  emptyText = "No matches",
  disabled = false,
  invalid = false,
  id,
  className,
  onSearchChange,
  loading = false,
  actions,
}: ComboboxProps) {
  const [open, setOpen] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const remote = Boolean(onSearchChange);

  const visible = React.useMemo(() => {
    if (remote || !search) return options;
    const needle = search.toLowerCase();
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(needle) ||
        opt.description?.toLowerCase().includes(needle),
    );
  }, [options, search, remote]);

  // Under a remote search the options are only the current matches, so the
  // chosen one may not be among them: it is remembered from when it was.
  const remembered = React.useRef<ComboboxOption | null>(null);
  const found = options.find((opt) => opt.value === value) ?? null;
  if (found) remembered.current = found;
  const selected =
    found ?? (remembered.current?.value === value ? remembered.current : null);

  const handleSearch = (next: string) => {
    setSearch(next);
    onSearchChange?.(next);
  };

  const typed = search.trim();
  const shown = (actions ?? []).filter(
    (action) => action.visible?.(typed) ?? true,
  );
  const topActions = shown.filter(
    (action) => (action.placement ?? "top") === "top",
  );
  const bottomActions = shown.filter(
    (action) => action.placement === "bottom",
  );

  const runAction = (action: ComboboxAction) => {
    // Closed first, so a form the action opens is not behind this popover.
    if (!action.keepOpen) setOpen(false);
    action.onSelect(typed);
  };

  const pick = (next: string) => {
    onChange(next);
    setOpen(false);
    onBlur?.();
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) onBlur?.();
      }}
    >
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-invalid={invalid}
          disabled={disabled}
          className={cn(
            "h-11 w-full justify-between font-normal",
            !selected && "text-muted-foreground",
            className,
          )}
        >
          <span className="truncate">{selected?.label ?? placeholder}</span>
          <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>

      {/* Not portalled: these live inside modals, and a portalled dropdown
          cannot be mouse-scrolled through the dialog's scroll lock. */}
      <PopoverContent
        align="start"
        portal={false}
        className="w-(--radix-popover-trigger-width) p-0"
      >
        <div className="flex items-center gap-2 border-b px-3">
          <Search className="size-4 shrink-0 opacity-50" />
          <Input
            value={search}
            onChange={(event) => handleSearch(event.target.value)}
            placeholder={searchPlaceholder}
            className="h-10 border-0 px-0 shadow-none focus-visible:ring-0"
          />
        </div>

        {/* Pinned above the list and never filtered, so "Create new …" stays
            reachable precisely when the search found nothing. */}
        {topActions.length > 0 ? (
          <div className="border-b p-1">
            {topActions.map((action) => (
              <ActionRow
                key={action.id}
                action={action}
                onRun={() => runAction(action)}
              />
            ))}
          </div>
        ) : null}

        {/* Stop the wheel reaching the modal body, so the page behind does not
            scroll once this list hits its end. */}
        <div
          className="max-h-64 overflow-y-auto overscroll-contain p-1"
          role="listbox"
          onWheel={(event) => event.stopPropagation()}
        >
          {loading ? (
            <p className="px-2 py-3 text-sm text-muted-foreground">Loading…</p>
          ) : visible.length === 0 ? (
            <p className="px-2 py-3 text-sm text-muted-foreground">
              {emptyText}
            </p>
          ) : (
            visible.map((opt) => (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={opt.value === value}
                onClick={() => pick(opt.value)}
                className="flex w-full items-start gap-2 rounded-md px-2 py-2 text-left text-sm hover:bg-accent hover:text-accent-foreground"
              >
                <Check
                  className={cn(
                    "mt-0.5 size-4 shrink-0",
                    opt.value === value ? "opacity-100" : "opacity-0",
                  )}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{opt.label}</span>
                  {opt.description ? (
                    <span className="block truncate text-xs text-muted-foreground">
                      {opt.description}
                    </span>
                  ) : null}
                </span>
              </button>
            ))
          )}
        </div>

        {bottomActions.length > 0 ? (
          <div className="border-t p-1">
            {bottomActions.map((action) => (
              <ActionRow
                key={action.id}
                action={action}
                onRun={() => runAction(action)}
              />
            ))}
          </div>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}

/** One action row — same shape as an option, so the list reads as one thing. */
function ActionRow({
  action,
  onRun,
}: {
  action: ComboboxAction;
  onRun: () => void;
}) {
  const icon =
    action.icon === undefined ? (
      <ChevronRight className="size-4" />
    ) : (
      action.icon
    );

  return (
    <button
      type="button"
      onClick={onRun}
      className="flex w-full items-start gap-2 rounded-md px-2 py-2 text-left text-sm font-medium text-primary hover:bg-accent hover:text-accent-foreground"
    >
      {icon ? <span className="mt-0.5 shrink-0">{icon}</span> : null}
      <span className="min-w-0 flex-1">
        <span className="block truncate">{action.label}</span>
        {action.description ? (
          <span className="block truncate text-xs font-normal text-muted-foreground">
            {action.description}
          </span>
        ) : null}
      </span>
    </button>
  );
}
