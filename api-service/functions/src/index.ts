import * as functions from "firebase-functions/v1";
import {initializeApp} from "firebase-admin/app";
import {Firestore} from "firebase-admin/firestore";
import * as logger from "firebase-functions/logger";
import {Storage} from "@google-cloud/storage";
import {onCall} from "firebase-functions/https";
import {Video} from "../../../shared/video";
import {
  signedWriteOptions,
  UploadConstraintError,
  validateUploadRequest,
} from "./upload-constraints";

initializeApp();

const firestore = new Firestore();
const storage = new Storage();

const rawVideoBucketName = "raw-videos-db";
const thumbnailBucketName = "thumbnails-db";

const videoCollectionId = "videos";

export const createUser = functions.auth.user().onCreate((user) => {
  const userInfo = {
    uid: user.uid,
    email: user.email,
    photoUrl: user.photoURL,
  };

  firestore.collection("users").doc(user.uid).set(userInfo);
  logger.info(`User created: ${JSON.stringify(userInfo)}`);
  return;
});

export const generateUploadUrl = onCall({maxInstances: 1}, async (request) => {
  if (!request.auth) {
    throw new functions.https.HttpsError(
      "failed-precondition",
      "The function must be called while authenticated"
    );
  }

  let upload;
  try {
    upload = validateUploadRequest(request.data);
  } catch (error) {
    const message = error instanceof UploadConstraintError ?
      error.message :
      "Invalid upload request.";
    throw new functions.https.HttpsError("invalid-argument", message);
  }

  const auth = request.auth;
  const videoBucket = storage.bucket(rawVideoBucketName);
  const thumbnailBucket = storage.bucket(thumbnailBucketName);
  const expiresAt = Date.now() + 60 * 1000;
  const fileName = `${auth.uid}-${Date.now()}.${upload.videoExtension}`;
  const thumbnailFileName =
      `${auth.uid}-${Date.now()}.${upload.thumbnailExtension}`;

  const videoId = fileName.split(".")[0];

  await firestore.collection(videoCollectionId).doc(videoId).set({
    id: videoId,
    uid: auth.uid,
    title: upload.title,
    description: upload.description,
    thumbnailFilename: thumbnailFileName,
  }, {merge: true});

  const [url] = await videoBucket.file(fileName).getSignedUrl(
    signedWriteOptions(
      upload.videoContentType,
      upload.videoContentLengthRange,
      expiresAt,
    ),
  );

  const [thumbnailUrl] =
    await thumbnailBucket.file(thumbnailFileName).getSignedUrl(
      signedWriteOptions(
        upload.thumbnailContentType,
        upload.thumbnailContentLengthRange,
        expiresAt,
      ),
    );

  return {
    url,
    fileName,
    thumbnailUrl,
    videoContentType: upload.videoContentType,
    thumbnailContentType: upload.thumbnailContentType,
    videoContentLengthRange: upload.videoContentLengthRange,
    thumbnailContentLengthRange: upload.thumbnailContentLengthRange,
  };
});

export const getVideos = onCall({maxInstances: 1}, async () => {
  const snapshot =
    await firestore
      .collection(videoCollectionId)
      .where("status", "==", "processed")
      .limit(10)
      .get();

  return snapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  })) as Video[];
});

