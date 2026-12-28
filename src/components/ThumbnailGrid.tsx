import { useEffect, useRef, useState } from "react";
import { ImageOff, Play } from "lucide-react";
import type { Story } from "@/utils/storyApi";

interface ThumbnailGridProps {
  stories: Story[];
  onSelect: (index: number) => void;
}

function Preview({ story }: { story: Story }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [visible, setVisible] = useState(false);
  const [failed, setFailed] = useState(false);
  const [duration, setDuration] = useState(0);
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    if (!window.IntersectionObserver) {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setVisible(true);
        observer.disconnect();
      }
    });
    observer.observe(video);
    return () => observer.disconnect();
  }, []);

  if (failed) return <ImageOff aria-label="Preview unavailable" />;
  if (story.mediaType === "image") {
    return <img src={story.mediaUrl} alt="" loading="lazy" onError={() => setFailed(true)} />;
  }
  return (
    <>
      <video ref={ref} src={visible ? story.mediaUrl + "#t=0.1" : undefined} muted playsInline
        preload="metadata" aria-hidden="true" onError={() => setFailed(true)}
        onLoadedMetadata={event => {
          const seconds = event.currentTarget.duration;
          if (Number.isFinite(seconds)) setDuration(Math.ceil(seconds));
        }} />
      <span className="clip-time" aria-hidden>
        <Play size={12} fill="currentColor" />
        {duration > 0 && Math.floor(duration / 60) + ":" + String(duration % 60).padStart(2, "0")}
      </span>
    </>
  );
}

export default function ThumbnailGrid({ stories, onSelect }: ThumbnailGridProps) {
  return (
    <div className="thumbnails">
      {stories.map((story, i) => (
        <button key={story.id} onClick={() => onSelect(i)} aria-label={"Open " + story.mediaType + " " + (i + 1)}>
          <Preview key={story.mediaUrl} story={story} />
        </button>
      ))}
    </div>
  );
}
