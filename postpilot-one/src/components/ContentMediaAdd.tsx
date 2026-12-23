"use client";
import { useRouter } from "next/navigation";
import { Uploader } from "./Uploader";
import { attachMediaAction } from "@/app/actions/content";

export function ContentMediaAdd({ contentId, projectId }: { contentId: string; projectId: string }) {
  const router = useRouter();
  return (
    <Uploader
      projectId={projectId}
      accept="video/*,image/*,audio/*,application/pdf,text/plain,.md,.srt,.vtt,.docx,.odt"
      label="Dateien hinzufügen"
      onUploaded={async (m) => { if (m.length) { await attachMediaAction(contentId, m.map((x) => x.id)); router.refresh(); } }}
    />
  );
}
