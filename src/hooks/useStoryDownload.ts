import { useEffect, useCallback, useRef, useState } from "react";
import { triggerHaptic } from "@/utils/haptics";
import { toast } from "sonner";
import type { Story } from "@/utils/storyApi";

const formats = new Map([
  ["image/jpeg", "jpg"], ["image/webp", "webp"], ["image/png", "png"], ["video/mp4", "mp4"],
]);

export function useStoryDownload() {
  const pending = useRef(new Set<string>());
  const [saving, setSaving] = useState<string[]>([]);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [started, setStarted] = useState<string | null>(null);
  useEffect(() => {
    if (!started) return;
    const timer = setTimeout(() => setStarted(null), 2200);
    return () => clearTimeout(timer);
  }, [started]);

  const downloadStory = useCallback(async (story: Story, username: string) => {
    if (pending.current.has(story.id)) return;
    setDownloadError(null);
    setStarted(null);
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
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = username + "_" + story.id + "." + extension;
      document.body.append(link);
      try {
        link.click();
        setStarted(story.id);
      } finally {
        link.remove();
        setTimeout(() => URL.revokeObjectURL(link.href), 30_000);
      }
    } catch {
      setDownloadError(story.id);
      toast.error("Download failed. Refresh the stories and try again.");
    } finally {
      pending.current.delete(story.id);
      setSaving([...pending.current]);
    }
  }, []);
  return { downloadStory, saving, started, downloadError };
}
