import { useState, useCallback, useEffect } from "react";
import { toast } from "sonner";

export function useFullscreen() {
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const changed = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", changed);
    return () => document.removeEventListener("fullscreenchange", changed);
  }, []);

  const toggleFullscreen = useCallback((ref: React.RefObject<HTMLElement>) => {
    if (!ref.current || !document.fullscreenEnabled) return;
    const action = document.fullscreenElement ? document.exitFullscreen() : ref.current.requestFullscreen();
    void action.catch(() => toast.error("Fullscreen is unavailable"));
  }, []);

  return { isFullscreen, toggleFullscreen };
}
