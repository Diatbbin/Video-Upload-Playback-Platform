import assert from "node:assert/strict";
import test from "node:test";
import {
  MAX_DESCRIPTION_LENGTH,
  MAX_TITLE_LENGTH,
  MAX_VIDEO_BYTES,
  MIN_VIDEO_BYTES,
  signedWriteOptions,
  UploadConstraintError,
  validateUploadRequest,
} from "../src/upload-constraints.ts";

function validInput(overrides: Record<string, unknown> = {}) {
  return {
    title: "A short title",
    description: "A short description",
    fileExtension: "mp4",
    fileSize: 10 * 1024 * 1024,
    thumbnailFileExtension: "png",
    thumbnailSize: 200 * 1024,
    ...overrides,
  };
}

test("rejects an executable video", () => {
  assert.throws(
    () => validateUploadRequest(validInput({fileExtension: "exe"})),
    (error: unknown) => {
      assert.ok(error instanceof UploadConstraintError);
      assert.match(error.message, /mp4, mov, or webm/);
      return true;
    },
  );
});

test("rejects a video over 500 MB", () => {
  assert.throws(
    () => validateUploadRequest(validInput({fileSize: MAX_VIDEO_BYTES + 1})),
    (error: unknown) => {
      assert.ok(error instanceof UploadConstraintError);
      assert.match(error.message, /1 MB and 500 MB/);
      return true;
    },
  );
});

test("rejects a video under 1 MB", () => {
  assert.throws(
    () => validateUploadRequest(validInput({fileSize: MIN_VIDEO_BYTES - 1})),
    (error: unknown) => {
      assert.ok(error instanceof UploadConstraintError);
      assert.match(error.message, /1 MB and 500 MB/);
      return true;
    },
  );
});

test("rejects a title or description that is empty or too long", () => {
  assert.throws(
    () => validateUploadRequest(validInput({title: "   "})),
    /Title is required/,
  );
  assert.throws(
    () => validateUploadRequest(validInput({
      title: "a".repeat(MAX_TITLE_LENGTH + 1),
    })),
    /100 characters or fewer/,
  );
  assert.throws(
    () => validateUploadRequest(validInput({
      description: "a".repeat(MAX_DESCRIPTION_LENGTH + 1),
    })),
    /2000 characters or fewer/,
  );
});

test("rejects an executable thumbnail", () => {
  assert.throws(
    () => validateUploadRequest(validInput({
      thumbnailFileExtension: "exe",
    })),
    /jpg, png, webp, or gif/,
  );
});

test("an allowed file is signed with a locked type and size range", () => {
  const upload = validateUploadRequest(validInput({
    fileExtension: ".MP4",
    fileSize: MIN_VIDEO_BYTES,
    title: "  Launch clip  ",
  }));
  const expiresAt = 1_700_000_000_000;
  const options = signedWriteOptions(
    upload.videoContentType,
    upload.videoContentLengthRange,
    expiresAt,
  );

  assert.equal(upload.title, "Launch clip");
  assert.equal(upload.videoExtension, "mp4");
  assert.equal(upload.videoContentType, "video/mp4");
  assert.equal(
    upload.videoContentLengthRange,
    `${MIN_VIDEO_BYTES},${MAX_VIDEO_BYTES}`,
  );
  assert.deepEqual(options, {
    version: "v4",
    action: "write",
    expires: expiresAt,
    contentType: "video/mp4",
    extensionHeaders: {
      "x-goog-content-length-range": `${MIN_VIDEO_BYTES},${MAX_VIDEO_BYTES}`,
    },
  });

  const atCap = validateUploadRequest(validInput({
    fileExtension: "webm",
    fileSize: MAX_VIDEO_BYTES,
    thumbnailFileExtension: "jpeg",
  }));
  assert.equal(atCap.videoContentType, "video/webm");
  assert.equal(atCap.thumbnailContentType, "image/jpeg");

  const mov = validateUploadRequest(validInput({fileExtension: "mov"}));
  assert.equal(mov.videoContentType, "video/quicktime");
});
