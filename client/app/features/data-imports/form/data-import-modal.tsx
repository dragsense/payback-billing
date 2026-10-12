import {
  DATA_IMPORT_EXTENSIONS,
  DATA_IMPORT_MAX_FILE_SIZE,
  type EDataImportType,
  type IDataImport,
  type IDataImportUpload,
} from "@payback-billing/contracts";
import { useEffect, useRef, useState } from "react";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { Checkbox } from "~/components/ui/checkbox";
import { useApiQueryKeyed, useI18n } from "~/hooks";
import { FieldShell } from "~/lib/form";
import type { TranslationKey } from "~/locales";
import type { MutationOpComponentProps } from "~/ops";
import { dataImportsService, dataImportUrls } from "../api";
import { acceptOf, importFileError, isImportFinished } from "../lib/file";
import { dataImportKeys } from "../query-keys";
import { ImportProgress } from "../view/import-progress";
import { RecentImports } from "../view/recent-imports";

const INPUT_CLASS =
  "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs outline-none";

export type DataImportModalConfig = {
  type: EDataImportType;
  /** Dialog title and one-line description. */
  title: TranslationKey;
  description: TranslationKey;
  /** Called once the import has run to its end, to refresh what it wrote. */
  onFinished?: () => void;
};

/** What the page may open the dialog with. */
type ImportPayload = {
  /** Billings: every invoice goes to this company, whatever the rows say. */
  companyId?: string;
  companyName?: string | null;
};

/**
 * A mapped import, in three steps: choose the sheet, say which of its columns
 * feeds which of ours, then watch it run. The op's own `submit` is the start
 * of the run — the upload before it and the polling after it go straight to
 * the import routes, which belong to this dialog alone.
 */
export function DataImportModal({
  config,
  isOpen,
  isPending,
  isError,
  error,
  close,
  submit,
  payload,
}: MutationOpComponentProps & { config: DataImportModalConfig }) {
  const { t } = useI18n();
  const { type } = config;
  const pinned = (payload ?? {}) as ImportPayload;

  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploaded, setUploaded] = useState<IDataImportUpload | null>(null);
  const [mapping, setMapping] = useState<Record<string, string | null>>({});
  const [options, setOptions] = useState<Record<string, boolean>>({});
  const [started, setStarted] = useState<IDataImport | null>(null);

  // Step 3: follow the import until it is over.
  const progress = useApiQueryKeyed(
    dataImportKeys.detail(type, started?.id ?? ""),
    () => dataImportsService.getOne(type, started!.id),
    {
      enabled: isOpen && started !== null,
      refetchInterval: (state) =>
        state.state.data && isImportFinished(state.state.data.status)
          ? false
          : 2000,
    },
  );
  const current = progress.data ?? started;
  const finished = current ? isImportFinished(current.status) : false;

  const reported = useRef<string | null>(null);
  useEffect(() => {
    if (current && finished && reported.current !== current.id) {
      reported.current = current.id;
      config.onFinished?.();
    }
  }, [current, finished, config]);

  if (!isOpen) return null;

  const reset = () => {
    setFile(null);
    setFileError(null);
    setUploaded(null);
    setMapping({});
    setOptions({});
    setStarted(null);
  };

  const handleClose = () => {
    // A sheet uploaded but never started is of no use to anyone — drop it now
    // rather than leaving it for the nightly clean-up.
    if (uploaded && !started) {
      void dataImportsService.cancel(type, uploaded.import.id).catch(() => {});
    }
    reset();
    close();
  };

  const chooseFile = (next: File | null) => {
    setFile(next);
    setFileError(next ? importFileError(next, t) : null);
  };

  const upload = async () => {
    if (!file) return;
    setUploading(true);
    setFileError(null);
    try {
      const result = await dataImportsService.upload(type, file);
      setUploaded(result);
      setMapping(result.mapping);
      setOptions(
        Object.fromEntries(
          result.options.map((option) => [option.key, option.default]),
        ),
      );
    } catch (cause) {
      setFileError(
        cause instanceof Error ? cause.message : t("dataImports.upload.failed"),
      );
    } finally {
      setUploading(false);
    }
  };

  const missing = (uploaded?.fields ?? []).filter(
    (field) => field.required && !mapping[field.key],
  );

  const start = () => {
    if (!uploaded) return;
    void submit({
      type,
      id: uploaded.import.id,
      mapping,
      options: {
        ...options,
        ...(pinned.companyId ? { companyId: pinned.companyId } : {}),
      },
    })
      .then((result) => setStarted(result as IDataImport))
      .catch(() => {});
  };

  const cancelRunning = () => {
    if (!current) return;
    void dataImportsService
      .cancel(type, current.id)
      .then(() => progress.refetch())
      .catch(() => {});
  };

  const step = started ? "progress" : uploaded ? "map" : "upload";

  return (
    <Modal
      open={isOpen}
      title={t(config.title)}
      description={t(config.description)}
      onClose={handleClose}
      className={MODAL_LARGE_CLASS}
      closeOnOverlay={false}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("dataImports.start.failed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={handleClose}>
            {step === "map"
              ? t("dataImports.actions.discard")
              : t("common.actions.close")}
          </Button>
          {step === "upload" ? (
            <Button
              type="button"
              disabled={!file || Boolean(fileError) || uploading}
              onClick={() => void upload()}
            >
              {uploading
                ? t("dataImports.upload.uploading")
                : t("dataImports.upload.submit")}
            </Button>
          ) : null}
          {step === "map" ? (
            <Button
              type="button"
              disabled={isPending || missing.length > 0}
              onClick={start}
            >
              {isPending
                ? t("dataImports.start.starting")
                : t("dataImports.start.submit", {
                    count: uploaded?.import.totalRows ?? 0,
                  })}
            </Button>
          ) : null}
          {step === "progress" && !finished ? (
            <Button type="button" variant="outline" onClick={cancelRunning}>
              {t("dataImports.actions.cancelImport")}
            </Button>
          ) : null}
          {step === "progress" && finished ? (
            <Button type="button" onClick={reset}>
              {t("dataImports.actions.another")}
            </Button>
          ) : null}
        </>
      }
    >
      <div className="grid gap-5">
        <ol className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {(["upload", "map", "progress"] as const).map((name, index) => (
            <li
              key={name}
              aria-current={step === name ? "step" : undefined}
              className={step === name ? "font-medium text-foreground" : undefined}
            >
              {index + 1}. {t(`dataImports.steps.${name}`)}
            </li>
          ))}
        </ol>

        {pinned.companyId ? (
          <p className="rounded-lg border border-border/70 bg-muted/20 p-3 text-sm">
            {t("dataImports.pinnedCompany", {
              name: pinned.companyName || pinned.companyId,
            })}
          </p>
        ) : null}

        {step === "upload" ? (
          <>
            <a
              href={dataImportUrls.template(type)}
              target="_blank"
              rel="noreferrer"
              className="text-sm text-primary underline underline-offset-4"
            >
              {t("dataImports.upload.template")}
            </a>

            <FieldShell
              name="data-import-file"
              label={t("dataImports.upload.file")}
            >
              <input
                id="data-import-file"
                type="file"
                accept={acceptOf(DATA_IMPORT_EXTENSIONS)}
                aria-invalid={Boolean(fileError)}
                aria-describedby="data-import-file-hint"
                onChange={(event) => chooseFile(event.target.files?.[0] ?? null)}
                className={`${INPUT_CLASS} file:mr-3 file:border-0 file:bg-transparent file:text-sm file:font-medium`}
              />
              <p
                id="data-import-file-hint"
                className={
                  fileError
                    ? "mt-1 text-xs text-destructive"
                    : "mt-1 text-xs text-muted-foreground"
                }
                role={fileError ? "alert" : undefined}
              >
                {fileError ??
                  t("dataImports.upload.hint", {
                    types: acceptOf(DATA_IMPORT_EXTENSIONS).replace(/,/g, ", "),
                    size: DATA_IMPORT_MAX_FILE_SIZE / (1024 * 1024),
                  })}
              </p>
            </FieldShell>

            <RecentImports type={type} enabled={isOpen} />
          </>
        ) : null}

        {step === "map" && uploaded ? (
          <>
            <p className="text-sm text-muted-foreground">
              {t("dataImports.map.intro", {
                file: uploaded.import.fileName,
                count: uploaded.import.totalRows,
              })}
            </p>

            <div className="overflow-x-auto rounded-lg border border-border/70">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-3 py-2 font-medium">
                      {t("dataImports.map.field")}
                    </th>
                    <th scope="col" className="px-3 py-2 font-medium">
                      {t("dataImports.map.column")}
                    </th>
                    <th scope="col" className="px-3 py-2 font-medium">
                      {t("dataImports.map.sample")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {uploaded.fields.map((field) => {
                    const header = mapping[field.key] ?? "";
                    const column = uploaded.headers.indexOf(header);
                    const sample =
                      column >= 0
                        ? uploaded.sampleRows
                            .map((row) => row[column])
                            .find(Boolean)
                        : undefined;
                    const unmet = field.required && !header;
                    return (
                      <tr
                        key={field.key}
                        className="border-t border-border/50 align-top"
                      >
                        <td className="px-3 py-2">
                          <label
                            htmlFor={`map-${field.key}`}
                            className="font-medium"
                          >
                            {field.label}
                            {field.required ? (
                              <span className="text-destructive"> *</span>
                            ) : null}
                          </label>
                          {field.hint ? (
                            <p className="text-xs text-muted-foreground">
                              {field.hint}
                            </p>
                          ) : null}
                        </td>
                        <td className="px-3 py-2">
                          <select
                            id={`map-${field.key}`}
                            value={header}
                            aria-invalid={unmet}
                            onChange={(event) =>
                              setMapping({
                                ...mapping,
                                [field.key]: event.target.value || null,
                              })
                            }
                            className={`${INPUT_CLASS} min-w-44 ${unmet ? "border-destructive" : ""}`}
                          >
                            <option value="">
                              {t("dataImports.map.notImported")}
                            </option>
                            {uploaded.headers.map((name, index) => (
                              <option key={index} value={name}>
                                {name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="max-w-56 truncate px-3 py-2 text-muted-foreground">
                          {sample ?? t("common.status.dash")}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {missing.length ? (
              <p className="text-sm text-destructive" role="alert">
                {t("dataImports.map.missing", {
                  fields: missing.map((field) => field.label).join(", "),
                })}
              </p>
            ) : null}

            {uploaded.options.map((option) => (
              <label key={option.key} className="flex items-start gap-2 text-sm">
                <Checkbox
                  className="mt-0.5"
                  checked={options[option.key] ?? false}
                  onCheckedChange={(checked) =>
                    setOptions({ ...options, [option.key]: checked === true })
                  }
                />
                <span className="grid gap-0.5">
                  {option.label}
                  {option.hint ? (
                    <span className="text-xs text-muted-foreground">
                      {option.hint}
                    </span>
                  ) : null}
                </span>
              </label>
            ))}
          </>
        ) : null}

        {step === "progress" && current ? (
          <>
            <ImportProgress item={current} />
            {!finished ? (
              <p className="text-sm text-muted-foreground">
                {t("dataImports.progress.background")}
              </p>
            ) : null}
          </>
        ) : null}
      </div>
    </Modal>
  );
}
