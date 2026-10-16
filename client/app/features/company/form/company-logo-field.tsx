import { useState } from "react";
import { FileUpload } from "~/components/form-ui";
import { useOp, type OpsStore } from "~/ops";

/** Company logo upload — files' `uploadFile`, picked into the page store. */
export const COMPANY_LOGO_UPLOAD_OP = "uploadFile";

/** Whether the store can upload a logo — render the field only then. */
export function canUploadCompanyLogo(store: OpsStore): boolean {
  return Boolean(store.config.ops[COMPANY_LOGO_UPLOAD_OP]);
}

/**
 * A company's logo: uploaded through `uploadFile`, kept as `companyLogoId`.
 * Mount only when {@link canUploadCompanyLogo}, so the lookup is safe.
 */
export function CompanyLogoField({
  store,
  label,
  initialUrl,
  value,
  onChange,
  folder = "companies",
}: {
  store: OpsStore;
  label: string;
  /** The logo already saved, shown until a new one is picked. */
  initialUrl: string | null;
  value: string | null;
  onChange: (id: string | null) => void;
  folder?: string;
}) {
  const upload = useOp(store, COMPANY_LOGO_UPLOAD_OP);
  const [url, setUrl] = useState(initialUrl);

  if (upload.kind !== "mutation") return null;

  return (
    <div className="grid gap-1.5 text-sm">
      <span className="font-medium">{label}</span>
      <FileUpload
        value={value && url ? ({ url, name: label, mimeType: "image/*" } as never) : null}
        acceptedTypes={["image/png", "image/jpeg", "image/webp", "image/svg+xml"]}
        maxSizeInMB={2}
        disabled={upload.isPending}
        onChange={(file) => {
          if (!file) {
            onChange(null);
            setUrl(null);
            return;
          }
          void upload
            .run({ file, folder })
            .then((result) => {
              const { id, url: next } = result as { id: string; url: string };
              onChange(id);
              setUrl(next);
            })
            .catch(() => {});
        }}
      />
    </div>
  );
}
