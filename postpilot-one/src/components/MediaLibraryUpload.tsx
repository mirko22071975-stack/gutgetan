"use client";
import { useRouter } from "next/navigation";
import { Uploader } from "./Uploader";

export function MediaLibraryUpload() {
  const router = useRouter();
  return <Uploader onUploaded={() => router.refresh()} label="Dateien hochladen" />;
}
