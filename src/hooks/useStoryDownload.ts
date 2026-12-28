import { useEffect, useCallback, useRef, useState } from "react";
import { useSWRConfig } from "swr";
import { triggerHaptic } from "@/utils/haptics";
import { toast } from "sonner";
import { saveSnap } from "@/utils/snapLibrary";
import { logger } from "@/utils/logger";
import type { Story } from "@/utils/storyApi";

const formats = new Map([
  ["image/jpeg", "jpg"], ["image/webp", "webp"], ["image/png", "png"], ["video/mp4", "mp4"],
]);

function downloadFile(blob: Blob, name: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 30_000);
  }
}

export function useStoryDownload() {
  const pending = useRef(new Set<string>());
  const [saving, setSaving] = useState<string[]>([]);
  const [downloadError, setDownloadError] = useState<{id: string; message: string}>();
  const [started, setStarted] = useState<{id: string; cloud: boolean}>();
  const { mutate } = useSWRConfig();
  useEffect(() => {
    if (!started) return;
    const timer = setTimeout(() => setStarted(undefined), 2200);
    return () => clearTimeout(timer);
  }, [started]);

  const downloadStory = useCallback(async (story: Story, username: string, owner?: string) => {
    if (pending.current.has(story.id)) return;
    setDownloadError(undefined);
    setStarted(undefined);
    triggerHaptic("light");
    pending.current.add(story.id);
    setSaving([...pending.current]);
    try {
      const response = await fetch(story.mediaUrl, {
        credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(60_000),
      });
      const type = response.headers.get("content-type")?.split(";")[0] ?? "";
      const extension = formats.get(type);
      if (!response.ok || !extension || !type.startsWith(story.mediaType + "/")) throw new Error();
      const blob = await response.blob();
      if (!blob.size) throw new Error();
      if (owner) {
        await saveSnap(owner, username + "." + story.id + "." + extension, blob);
        void mutate(key => Array.isArray(key) && key[0] === "saved-snaps" && key[1] === owner);
        toast.success("Saved to your private library.");
      } else {
        downloadFile(blob, username + "_" + story.id + "." + extension);
      }
      setStarted({ id: story.id, cloud: !!owner });
    } catch (error) {
      logger.error("Snap save failed");
      const message = !owner ? "Download failed. Refresh the stories and try again."
        : error instanceof Error && error.message === "Too large" ? "Over the 50 MB library limit. Download to your device instead."
        : "Could not save to your library. Check your connection or sign in again.";
      setDownloadError({ id: story.id, message });
      toast.error(message);
    } finally {
      pending.current.delete(story.id);
      setSaving([...pending.current]);
    }
  }, [mutate]);
  return { downloadStory, saving, started, downloadError };
}
