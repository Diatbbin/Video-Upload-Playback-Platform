import { httpsCallable } from 'firebase/functions';
import { functions } from './firebase';
import { validateUploadRequest } from '../../../api-service/functions/src/upload-constraints';

interface GenerateUploadUrlResponse {
    url: string;
    fileName: string;
    thumbnailUrl: string;
    videoContentType: string;
    thumbnailContentType: string;
    videoContentLengthRange: string;
    thumbnailContentLengthRange: string;
}

const generateUploadUrl = httpsCallable<
    Record<string, unknown>,
    GenerateUploadUrlResponse
>(functions, 'generateUploadUrl');
const getVideosFunction = httpsCallable(functions, 'getVideos');

export interface Video {
    id?: string;
    uid?: string;
    filename?: string;
    status?: "processing" | "processed" | "failed";
    title?: string;
    description?: string;
    thumbnailFilename?: string;
  }

async function putWithSignedUrl(
    file: File,
    url: string,
    contentType: string,
    contentLengthRange: string,
) {
    const result = await fetch(url, {
        method: 'PUT',
        body: file,
        headers: {
            'Content-Type': contentType,
            'x-goog-content-length-range': contentLengthRange,
        },
    });

    if (!result.ok) {
        throw new Error(`Failed to upload file: ${file.name}. Status code: ${result.status}`);
    }
}

async function uploadFileWithSignedUrl(videofile: File, thumbnailFile: File, title: string, description: string) {
    const upload = validateUploadRequest({
        fileExtension: videofile.name.split('.').pop(),
        thumbnailFileExtension: thumbnailFile.name.split('.').pop(),
        fileSize: videofile.size,
        thumbnailSize: thumbnailFile.size,
        title: title,
        description: description,
    });

    const response = await generateUploadUrl({
        fileExtension: upload.videoExtension,
        thumbnailFileExtension: upload.thumbnailExtension,
        fileSize: videofile.size,
        thumbnailSize: thumbnailFile.size,
        title: upload.title,
        description: upload.description,
    });

    await putWithSignedUrl(
        videofile,
        response.data.url,
        response.data.videoContentType,
        response.data.videoContentLengthRange,
    );
    await putWithSignedUrl(
        thumbnailFile,
        response.data.thumbnailUrl,
        response.data.thumbnailContentType,
        response.data.thumbnailContentLengthRange,
    );
}

export async function uploadVideo(videoFile: File, thumbnailFile: File, title: string, description: string) {
    try {
        return uploadFileWithSignedUrl(videoFile, thumbnailFile, title, description);
    } catch (error) {
        throw new Error(`Failed to upload video: ${error}`);
    }
}

export async function getVideos() {
  const response = await getVideosFunction();
  return response.data as Video[] ?? []
}
