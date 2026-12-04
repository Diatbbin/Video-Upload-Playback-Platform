'use client';

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { uploadVideo } from "../firebase/function";
import {
    MAX_DESCRIPTION_LENGTH,
    MAX_TITLE_LENGTH,
} from "../../../api-service/functions/src/upload-constraints";
import styles from "./upload-page.module.css";

export default function UploadPage() {
    const router = useRouter()
    const [title, setTitle] = useState("");
    const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
    const [videoFile, setVideoFile] = useState<File | null>(null);
    const [description, setDescription] = useState("")
    const [isUploading, setIsUploading] = useState(false);
    const [fileInputsKey, setFileInputsKey] = useState(0);

    const resetForm = () => {
        setTitle("");
        setDescription("");
        setThumbnailFile(null);
        setVideoFile(null);
        setFileInputsKey((k) => k + 1);
    };

    const handleUpload = async (videoFile: File, thumbnailFile: File, title: string, description: string) => {
        setIsUploading(true);

        try {
            await uploadVideo(videoFile,thumbnailFile, title, description);
            alert("File uploaded successfully");
            resetForm();
            router.refresh();
        } catch (error) {
            alert(`Failed to upload file: ${error}`);
        } finally {
            setIsUploading(false);
        }
    }

    const onSubmitUpload = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (!title.trim()) {
            alert("Please enter a title.");
            return;
        }
        
        if (!description.trim()) {
            alert("Please enter a description.");
            return;
        }
          
        if (!thumbnailFile) {
            alert("Please select a thumbnail.");
            return;
        }
          
        if (!videoFile) {
            alert("Please select a video file.");
            return;
        }

        await handleUpload(videoFile, thumbnailFile, title, description);
    }

    return (
        <main className={styles.page}>
            <h1 className={styles.heading}>Upload Video</h1>

            <form className={styles.form} onSubmit={onSubmitUpload}>
                <label className={styles.label}>
                    Title
                    <input 
                        className={styles.input}
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="Enter title"
                        maxLength={MAX_TITLE_LENGTH}
                        required
                    />
                </label>

                <label className={styles.label}>
                    Description
                    <textarea 
                        className={styles.textarea}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="Enter video description"
                        maxLength={MAX_DESCRIPTION_LENGTH}
                        required
                    />
                </label>

                <label className={styles.label}>
                    Thumbnail image
                    <input 
                        key={`thumbnail-${fileInputsKey}`}
                        className={styles.input}
                        type="file"
                        accept=".jpg,.jpeg,.png,.webp,.gif,image/jpeg,image/png,image/webp,image/gif"
                        onChange={(e) => setThumbnailFile(e.target.files?.item(0) ?? null)}
                        placeholder="Upload thumbnail image"
                        required
                    />

                    <span className={styles.fileName}>
                        JPG, PNG, WEBP, or GIF, up to 5 MB.
                        Selected: {thumbnailFile?.name ?? "none"}
                    </span>
                </label>

                <label className={styles.label}>
                    Video file
                    <input 
                        key={`video-${fileInputsKey}`}
                        className={styles.input}
                        type="file"
                        accept=".mp4,.mov,.webm,video/mp4,video/quicktime,video/webm"
                        onChange={(e) => setVideoFile(e.target.files?.item(0) ?? null)}
                        placeholder="Upload video file"
                        required
                    />

                    <span className={styles.fileName}>
                        MP4, MOV, or WEBM, between 1 MB and 500 MB.
                        Selected: {videoFile?.name ?? "none"}
                    </span>
                </label>

                <button 
                    className={styles.button} type="submit" disabled={isUploading}>
                    {isUploading ? "Uploading..." : "Upload"}
                </button>
            </form>
        </main>
    )
}