import { useCallback, useEffect, useRef, useState } from "react";
import type { Story } from "@/utils/storyApi";
import { logger } from "@/utils/logger";

export function usePlayback(story: Story, holding: boolean, mark: () => void) {
  const video = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState<string>();
  const [failed, setFailed] = useState(false);
  const [paused, setPaused] = useState(false);
  const [hidden, setHidden] = useState(document.hidden);
  const [muted, setMuted] = useState(true);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    setReady(undefined);
    setFailed(false);
    setProgress(0);
    setPaused(false);
  }, [story]);

  useEffect(() => {
    const visibility = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", visibility);
    return () => document.removeEventListener("visibilitychange", visibility);
  }, []);

  useEffect(() => {
    const player = video.current;
    if (!player || player.ended) return;
    if (paused || hidden || holding) player.pause();
    else void player.play().catch(error => {
      if (player !== video.current || error.name === "AbortError") return;
      logger.error("Playback needs a user gesture");
      setPaused(true);
    });
  }, [story, paused, hidden, holding, failed]);

  useEffect(() => {
    if (ready === story.id && !hidden && !failed) mark();
  }, [story.id, ready, hidden, failed, mark]);

  const togglePause = useCallback(() => {
    const player = video.current;
    if (!player) return;
    if (player.ended) {
      player.currentTime = 0;
      setProgress(0);
      void player.play().catch(() => setPaused(true));
    } else setPaused(value => !value);
  }, []);

  const onReady = useCallback(() => setReady(story.id), [story.id]);
  const onError = useCallback(() => setFailed(true), []);
  const toggleMute = useCallback(() => setMuted(value => !value), []);
  const onTimeUpdate = useCallback(() => {
    const player = video.current;
    if (player && player.duration > 0) setProgress(player.currentTime / player.duration);
  }, []);
  return { video, paused, muted, failed, togglePause, toggleMute, onReady, onError,
    progress: story.mediaType === "image" ? 1 : progress, onTimeUpdate };
}
