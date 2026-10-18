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

    assertContentMatches(file);

    if (validateImageDimensions && isImageMime(file.mimetype)) {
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

/** What the first bytes say an image really is — the browser's claim isn't trusted. */
function sniffImage(buffer: Buffer): string | null {
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return "image/png";
  }
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "image/jpeg";
  const head = buffer.subarray(0, 12).toString("latin1");
  if (head.startsWith("GIF87a") || head.startsWith("GIF89a")) return "image/gif";
  if (head.startsWith("RIFF") && head.slice(8, 12) === "WEBP") return "image/webp";
  return null;
}

const ZIP_MAGIC = Buffer.from([0x50, 0x4b, 0x03, 0x04]);
const OLE_MAGIC = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);

function startsWith(buffer: Buffer, magic: Buffer): boolean {
  return buffer.subarray(0, magic.length).equals(magic);
}

/** Text: no NUL bytes in the first 8 KB. */
function looksLikeText(buffer: Buffer): boolean {
  return !buffer.subarray(0, 8192).includes(0);
}

/**
 * The bytes must be what the upload claims: an image is a real PNG / JPEG /
 * GIF / WebP (SVG is refused — it can carry script), a PDF starts `%PDF`,
 * an Office file is a zip or OLE container, CSV / text is text. The claimed
 * type of an image is replaced by the sniffed one.
 */
function assertContentMatches(file: Express.Multer.File): void {
  const buffer = file.buffer;
  if (!buffer?.length) return;
  const mime = file.mimetype.toLowerCase();
  const reject = () => {
    throw new BadRequestException("The file's contents don't match its type");
  };

  if (mime === "image/svg+xml" || /\.svgz?$/i.test(file.originalname)) {
    throw new BadRequestException(
      "SVG images aren't accepted — upload PNG, JPG, GIF or WebP",
    );
  }
  if (mime.startsWith("image/")) {
    const real = sniffImage(buffer);
    if (!real) reject();
    file.mimetype = real!;
    return;
  }
  if (mime === "application/pdf") {
    if (!buffer.subarray(0, 5).toString("latin1").startsWith("%PDF")) reject();
    return;
  }
  if (
    mime === "application/zip" ||
    mime.startsWith("application/vnd.openxmlformats-officedocument") ||
    mime.startsWith("application/vnd.oasis.opendocument")
  ) {
    if (!startsWith(buffer, ZIP_MAGIC)) reject();
    return;
  }
  if (mime === "application/vnd.ms-excel" || mime === "application/msword") {
    // Browsers label .csv as ms-excel too.
    if (!startsWith(buffer, OLE_MAGIC) && !looksLikeText(buffer)) reject();
    return;
  }
  if (mime.startsWith("text/") || mime === "application/json") {
    if (!looksLikeText(buffer)) reject();
  }
}
