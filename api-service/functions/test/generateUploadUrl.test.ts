import firebaseFunctionsTest from "firebase-functions-test";
import {CallableRequest} from "firebase-functions/v2/https";
import {generateUploadUrl} from "../src/index";
import {
  mockFile,
  mockFirestoreSet,
  mockGetSignedUrl,
  signedUploadUrl,
} from "./uploadMocks";

jest.mock("firebase-admin/app", () => ({
  initializeApp: jest.fn(),
}));

jest.mock("firebase-admin/firestore", () => {
  const {mockFirestoreSet: set} = require("./uploadMocks");
  return {
    Firestore: jest.fn().mockImplementation(() => ({
      collection: jest.fn().mockReturnValue({
        doc: jest.fn().mockReturnValue({
          set,
        }),
      }),
    })),
  };
});

jest.mock("@google-cloud/storage", () => {
  const {mockFile: file} = require("./uploadMocks");
  return {
    Storage: jest.fn().mockImplementation(() => ({
      bucket: jest.fn().mockReturnValue({
        file,
      }),
    })),
  };
});

const testEnv = firebaseFunctionsTest({
  projectId: "demo-video-platform",
});

const wrapped = testEnv.wrap(generateUploadUrl);

function uploadRequest(fileExtension: unknown): CallableRequest {
  return {
    data: {
      fileExtension,
      thumbnailFileExtension: "png",
      title: "Clip",
      description: "A short clip",
    },
    auth: {
      uid: "user-1",
    },
  } as CallableRequest;
}

afterAll(() => {
  testEnv.cleanup();
});

describe("generateUploadUrl video extension", () => {
  const rejectedExtensions = [
    "exe", ".exe", "EXE", "gif", "mp4.exe", "", ".MP4", ".webm", ".WMV",
  ];

  it.each(rejectedExtensions)(
    "rejects %p before Firestore or a signed URL",
    async (fileExtension) => {
      await expect(wrapped(uploadRequest(fileExtension)))
        .rejects.toMatchObject({code: "invalid-argument"});

      expect(mockFirestoreSet).not.toHaveBeenCalled();
      expect(mockFile).not.toHaveBeenCalled();
      expect(mockGetSignedUrl).not.toHaveBeenCalled();
    }
  );

  it.each([
    ["mp4", "mp4"],
    ["MP4", "mp4"],
    ["mov", "mov"],
    ["webm", "webm"],
    ["WEBM", "webm"],
    ["avi", "avi"],
    ["WMV", "wmv"],
    ["MKV", "mkv"],
  ])(
    "returns a signed URL for %p as .%s",
    async (fileExtension, normalized) => {
      const result = await wrapped(uploadRequest(fileExtension));

      expect(result.url).toBe(signedUploadUrl);
      expect(result.fileName).toMatch(
        new RegExp(`^user-1-\\d+\\.${normalized}$`)
      );
      expect(mockFile).toHaveBeenNthCalledWith(1, result.fileName);
      expect(mockFirestoreSet).toHaveBeenCalledTimes(1);
      expect(mockGetSignedUrl).toHaveBeenCalled();
    }
  );
});
