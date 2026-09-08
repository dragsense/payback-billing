import { useState } from "react";
import {
  EFileType,
  isSystemFileFolder,
  type IFileUpload,
} from "@payback-billing/contracts";
import {
  Eye,
  FileAudio,
  FileImage,
  FileQuestion,
  FileText,
  FileVideo,
  Trash2,
} from "lucide-react";
import { Button } from "~/components/ui/button";
import { useDateFormat } from "~/features/settings";
import { cn } from "~/lib/utils";

function formatFileSize(size: number): string {
  if (size >= 1024 * 1024) return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  return `${(size / 1024).toFixed(1)} KB`;
}

function typeIcon(type: EFileType | string) {
  switch (type) {
    case EFileType.IMAGE:
      return FileImage;
    case EFileType.DOCUMENT:
      return FileText;
    case EFileType.VIDEO:
      return FileVideo;
    case EFileType.AUDIO:
      return FileAudio;
    default:
      return FileQuestion;
  }
}

export type FileGridCardProps = {
  item: IFileUpload;
  onDelete?: (id: string) => void;
  deletePending?: boolean;
};

export function FileGridCard({
  item,
  onDelete,
  deletePending,
}: FileGridCardProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const { formatDate } = useDateFormat();
  const canDelete = !isSystemFileFolder(item.folder) && Boolean(onDelete);
  const isImage =
    item.type === EFileType.IMAGE || item.mimeType?.startsWith("image/");
  const showImage = isImage && !!item.url && !imageFailed;
  const TypeIcon = typeIcon(item.type);

  return (
    <div className="group flex h-full min-w-0 flex-col overflow-hidden rounded-lg border bg-background transition-colors hover:border-primary/40 hover:bg-muted/20">
      <button
        type="button"
        className="relative aspect-[4/3] w-full overflow-hidden bg-muted/40"
        onClick={() => {
          if (item.url) window.open(item.url, "_blank", "noopener,noreferrer");
        }}
        title={item.name}
      >
        {showImage ? (
          <img
            src={item.url}
            alt={item.name}
            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
            loading="lazy"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-muted-foreground">
            <TypeIcon className="h-10 w-10" />
            <span className="max-w-[90%] truncate px-2 text-xs capitalize">
              {item.type}
            </span>
          </div>
        )}
        <span className="absolute left-2 top-2 max-w-[calc(100%-1rem)] truncate rounded border border-primary/25 bg-primary/10 px-1.5 py-0.5 text-[10px] capitalize text-primary backdrop-blur-sm">
          {item.type}
        </span>
      </button>

      <div className="flex min-w-0 flex-1 flex-col gap-2 p-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium" title={item.name}>
            {item.name}
          </p>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {item.mimeType || "—"}
          </p>
        </div>
        <div className="mt-auto flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>{formatFileSize(item.size)}</span>
          <span className="truncate">{formatDate(item.createdAt)}</span>
        </div>
        <div className="flex items-center gap-1 border-t pt-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 px-2"
            onClick={() => {
              if (item.url)
                window.open(item.url, "_blank", "noopener,noreferrer");
            }}
          >
            <Eye className="size-3.5" />
          </Button>
          {canDelete ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className={cn("h-8 px-2 text-destructive")}
              disabled={deletePending}
              onClick={() => onDelete?.(item.id)}
            >
              <Trash2 className="size-3.5" />
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
