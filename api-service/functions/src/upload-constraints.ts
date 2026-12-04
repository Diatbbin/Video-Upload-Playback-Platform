export const MIN_VIDEO_BYTES = 1024 * 1024;
export const MAX_VIDEO_BYTES = 500 * 1024 * 1024;
export const MAX_TITLE_LENGTH = 100;
export const MAX_DESCRIPTION_LENGTH = 2000;
export const MIN_THUMBNAIL_BYTES = 1;
export const MAX_THUMBNAIL_BYTES = 5 * 1024 * 1024;

const VIDEO_CONTENT_TYPES: Record<string, string> = {
  mp4: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
};

const THUMBNAIL_CONTENT_TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
};

/** Thrown when an upload request breaks a limit. */
export class UploadConstraintError extends Error {
  /**
   * @param {string} message What the caller should change.
   */
  constructor(message: string) {
    super(message);
    this.name = "UploadConstraintError";
  }
}

export interface ValidatedUpload {
  title: string;
  description: string;
  videoExtension: string;
  videoContentType: string;
  videoContentLengthRange: string;
  thumbnailExtension: string;
  thumbnailContentType: string;
  thumbnailContentLengthRange: string;
}

/**
 * Signed-URL options that lock the object type and size.
 * The browser must send Content-Type and x-goog-content-length-range
 * with these exact values or Cloud Storage rejects the upload.
 * @param {string} contentType Locked Content-Type for the object.
 * @param {string} contentLengthRange Inclusive byte range, "min,max".
 * @param {number} expiresAt Expiry time in milliseconds since epoch.
 * @return {object} Options for Storage.file().getSignedUrl.
 */
export function signedWriteOptions(
  contentType: string,
  contentLengthRange: string,
  expiresAt: number,
) {
  return {
    version: "v4" as const,
    action: "write" as const,
    expires: expiresAt,
    contentType,
    extensionHeaders: {
      "x-goog-content-length-range": contentLengthRange,
    },
  };
}

/**
 * Checks an upload request before any signed URL is minted.
 * @param {unknown} input Callable payload from the browser.
 * @return {ValidatedUpload} Normalized fields and the headers to sign.
 */
export function validateUploadRequest(input: unknown): ValidatedUpload {
  if (input === null || typeof input !== "object") {
    throw new UploadConstraintError("Upload details are required.");
  }

  const data = input as Record<string, unknown>;
  const title = requiredText(
    data.title,
    "Title",
    MAX_TITLE_LENGTH,
  );
  const description = requiredText(
    data.description,
    "Description",
    MAX_DESCRIPTION_LENGTH,
  );
  const videoExtension = fileExtension(data.fileExtension, "Video");
  const videoContentType = VIDEO_CONTENT_TYPES[videoExtension];
  if (!videoContentType) {
    throw new UploadConstraintError(
      "Video must be an mp4, mov, or webm file.",
    );
  }

  assertByteRange(
    data.fileSize,
    "Video",
    MIN_VIDEO_BYTES,
    MAX_VIDEO_BYTES,
    "Video must be between 1 MB and 500 MB.",
  );

  const thumbnailExtension = fileExtension(
    data.thumbnailFileExtension,
    "Thumbnail",
  );
  const thumbnailContentType = THUMBNAIL_CONTENT_TYPES[thumbnailExtension];
  if (!thumbnailContentType) {
    throw new UploadConstraintError(
      "Thumbnail must be a jpg, png, webp, or gif image.",
    );
  }

  assertByteRange(
    data.thumbnailSize,
    "Thumbnail",
    MIN_THUMBNAIL_BYTES,
    MAX_THUMBNAIL_BYTES,
    "Thumbnail must be 5 MB or smaller.",
  );

  return {
    title,
    description,
    videoExtension,
    videoContentType,
    videoContentLengthRange: `${MIN_VIDEO_BYTES},${MAX_VIDEO_BYTES}`,
    thumbnailExtension,
    thumbnailContentType,
    thumbnailContentLengthRange:
      `${MIN_THUMBNAIL_BYTES},${MAX_THUMBNAIL_BYTES}`,
  };
}

/**
 * @param {unknown} value Raw text field.
 * @param {string} label Field name used in the error.
 * @param {number} maxLength Maximum allowed characters after trimming.
 * @return {string} Trimmed text.
 */
function requiredText(
  value: unknown,
  label: string,
  maxLength: number,
): string {
  if (typeof value !== "string") {
    throw new UploadConstraintError(`${label} is required.`);
  }
  const text = value.trim();
  if (!text) {
    throw new UploadConstraintError(`${label} is required.`);
  }
  if (text.length > maxLength) {
    throw new UploadConstraintError(
      `${label} must be ${maxLength} characters or fewer.`,
    );
  }
  return text;
}

/**
 * @param {unknown} value Extension, with or without a leading dot.
 * @param {string} label File role used in the error.
 * @return {string} Lowercase extension without the dot.
 */
function fileExtension(value: unknown, label: string): string {
  if (typeof value !== "string") {
    throw new UploadConstraintError(`${label} file extension is required.`);
  }
  const normalized = value.trim().toLowerCase().replace(/^\./, "");
  if (!/^[a-z0-9]+$/.test(normalized)) {
    throw new UploadConstraintError(`${label} file extension is invalid.`);
  }
  return normalized;
}

/**
 * @param {unknown} value Declared object size in bytes.
 * @param {string} label File role used when the size is not an integer.
 * @param {number} minBytes Inclusive minimum.
 * @param {number} maxBytes Inclusive maximum.
 * @param {string} rangeMessage Message when the size is outside the range.
 */
function assertByteRange(
  value: unknown,
  label: string,
  minBytes: number,
  maxBytes: number,
  rangeMessage: string,
): void {
  if (typeof value !== "number" || !Number.isInteger(value)) {
    throw new UploadConstraintError(`${label} file size is required.`);
  }
  if (value < minBytes || value > maxBytes) {
    throw new UploadConstraintError(rangeMessage);
  }
}
