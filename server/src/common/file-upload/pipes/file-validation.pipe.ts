import {
  BadRequestException,
  type PipeTransform,
} from "@nestjs/common";
import { EFileType } from "@payback-billing/contracts";
import { imageSize } from "image-size";
import { detectFileType } from "../utils/detect-file-type";

export type FileValidationOptions = {
  maxSize?: number;
  minSize?: number;
  required?: boolean;
  allowedMimeTypes?: string[];
  allowedExtensions?: string[];
  allowedTypes?: EFileType[];
  /** When true, reads width/height via `image-size` (no sharp). */
  validateImageDimensions?: boolean;
  minWidth?: number;
  maxWidth?: number;
  minHeight?: number;
  maxHeight?: number;
  /** Require landscape banner (width ≥ 2× height). */
  validateBannerAspectRatio?: boolean;
};

const DEFAULT_MAX = 50 * 1024 * 1024;
const DEFAULT_MIN = 1;

const IMAGE_MIME = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/gif",
  "image/webp",
  "image/svg+xml",
];

function isImageMime(mime: string): boolean {
  return mime.toLowerCase().startsWith("image/");
}

function fileExtension(originalName: string): string | undefined {
  const parts = originalName.split(".");
  if (parts.length < 2) return undefined;
  return parts.pop()?.toLowerCase();
}

/**
 * Upload validation — size / mime / extension / category.
 * Optional image dimensions use lightweight `image-size` (not sharp).
 */
export class FileValidationPipe implements PipeTransform {
  constructor(private readonly options: FileValidationOptions = {}) {}

  async transform(
    file?: Express.Multer.File,
  ): Promise<Express.Multer.File | undefined> {
    const {
      maxSize = DEFAULT_MAX,
      minSize = DEFAULT_MIN,
      required = false,
      allowedMimeTypes,
      allowedExtensions,
      allowedTypes,
      validateImageDimensions = false,
    } = this.options;

    if (!file) {
      if (required) throw new BadRequestException("File is required");
      return undefined;
    }

    if (file.size < minSize) {
      throw new BadRequestException(`File too small (min ${minSize} bytes)`);
    }
    if (file.size > maxSize) {
      throw new BadRequestException(`File too large (max ${maxSize} bytes)`);
    }

    if (
      allowedMimeTypes?.length &&
      !allowedMimeTypes.includes(file.mimetype)
    ) {
      throw new BadRequestException(
        `Unsupported file type: ${file.mimetype}`,
      );
    }

    if (allowedExtensions?.length) {
      const ext = fileExtension(file.originalname);
      if (!ext || !allowedExtensions.includes(ext)) {
        throw new BadRequestException(
          `Invalid file extension. Allowed: ${allowedExtensions.join(", ")}`,
        );
      }
    }

    if (allowedTypes?.length) {
      const detected = detectFileType(file.mimetype);
      if (!allowedTypes.includes(detected)) {
        throw new BadRequestException(
          `Invalid file category. Allowed: ${allowedTypes.join(", ")}`,
        );
      }
    }

    if (
      validateImageDimensions &&
      isImageMime(file.mimetype) &&
      file.mimetype !== "image/svg+xml"
    ) {
      await this.validateDimensions(file);
    }

    return file;
  }

  private async validateDimensions(
    file: Express.Multer.File,
  ): Promise<void> {
    if (!file.buffer?.length) {
      throw new BadRequestException("Invalid image data");
    }

    let width: number | undefined;
    let height: number | undefined;
    try {
      const meta = imageSize(file.buffer);
      width = meta.width;
      height = meta.height;
    } catch {
      throw new BadRequestException("Failed to validate image: invalid file");
    }

    if (!width || !height) {
      throw new BadRequestException("Invalid image data");
    }

    const {
      minWidth,
      maxWidth,
      minHeight,
      maxHeight,
      validateBannerAspectRatio,
    } = this.options;

    if (minWidth && width < minWidth) {
      throw new BadRequestException(
        `Image width must be at least ${minWidth}px (current: ${width}px)`,
      );
    }
    if (minHeight && height < minHeight) {
      throw new BadRequestException(
        `Image height must be at least ${minHeight}px (current: ${height}px)`,
      );
    }
    if (maxWidth && width > maxWidth) {
      throw new BadRequestException(
        `Image width must not exceed ${maxWidth}px (current: ${width}px)`,
      );
    }
    if (maxHeight && height > maxHeight) {
      throw new BadRequestException(
        `Image height must not exceed ${maxHeight}px (current: ${height}px)`,
      );
    }
    if (validateBannerAspectRatio && width / height < 2) {
      throw new BadRequestException(
        "Image must be in banner format (landscape). Width should be at least 2x the height.",
      );
    }
  }
}

/** Images — size + mime + optional dimensions. */
export class ImageValidationPipe extends FileValidationPipe {
  constructor(
    options?: Pick<
      FileValidationOptions,
      | "maxSize"
      | "minSize"
      | "required"
      | "minWidth"
      | "maxWidth"
      | "minHeight"
      | "maxHeight"
      | "validateBannerAspectRatio"
      | "validateImageDimensions"
    >,
  ) {
    super({
      maxSize: options?.maxSize ?? 5 * 1024 * 1024,
      minSize: options?.minSize ?? 1,
      required: options?.required ?? true,
      allowedMimeTypes: IMAGE_MIME,
      allowedTypes: [EFileType.IMAGE],
      validateImageDimensions: options?.validateImageDimensions ?? true,
      minWidth: options?.minWidth,
      maxWidth: options?.maxWidth,
      minHeight: options?.minHeight,
      maxHeight: options?.maxHeight,
      validateBannerAspectRatio: options?.validateBannerAspectRatio,
    });
  }
}

export class DocumentValidationPipe extends FileValidationPipe {
  constructor(
    options?: Pick<
      FileValidationOptions,
      "maxSize" | "minSize" | "required" | "allowedMimeTypes"
    >,
  ) {
    super({
      maxSize: options?.maxSize ?? 10 * 1024 * 1024,
      minSize: options?.minSize ?? 1,
      required: options?.required ?? true,
      allowedMimeTypes: options?.allowedMimeTypes ?? [
        "application/pdf",
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "text/plain",
        "text/csv",
      ],
      allowedTypes: [EFileType.DOCUMENT],
    });
  }
}

export class VideoValidationPipe extends FileValidationPipe {
  constructor(
    options?: Pick<FileValidationOptions, "maxSize" | "minSize" | "required">,
  ) {
    super({
      maxSize: options?.maxSize ?? 100 * 1024 * 1024,
      minSize: options?.minSize ?? 1,
      required: options?.required ?? true,
      allowedTypes: [EFileType.VIDEO],
    });
  }
}

export class AudioValidationPipe extends FileValidationPipe {
  constructor(
    options?: Pick<FileValidationOptions, "maxSize" | "minSize" | "required">,
  ) {
    super({
      maxSize: options?.maxSize ?? 20 * 1024 * 1024,
      minSize: options?.minSize ?? 1,
      required: options?.required ?? true,
      allowedTypes: [EFileType.AUDIO],
    });
  }
}
