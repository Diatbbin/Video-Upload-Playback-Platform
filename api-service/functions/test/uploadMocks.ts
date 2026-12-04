export const signedUploadUrl = "https://signed.example/upload";

export const mockGetSignedUrl = jest.fn(() =>
  Promise.resolve([signedUploadUrl])
);

export const mockFile = jest.fn(() => ({
  getSignedUrl: mockGetSignedUrl,
}));

export const mockFirestoreSet = jest.fn(() => Promise.resolve());
