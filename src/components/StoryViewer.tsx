import { useCallback, useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Check, ChevronLeft, ChevronRight, Download, Maximize, Minimize, X } from "lucide-react";
import { useStoryDownload } from "@/hooks/useStoryDownload";
import { useFullscreen } from "@/hooks/useFullscreen";
import { useTouchGestures } from "@/hooks/useTouchGestures";
import type { Story } from "@/utils/storyApi";
import "./StoryViewer.css";

interface StoryViewerProps {
  stories: Story[];
  username: string;
  avatar?: string;
  activeIndex: number;
  onIndexChange: (index: number) => void;
  onClose: () => void;
}

export default function StoryViewer({ stories, username, avatar, activeIndex, onIndexChange, onClose }: StoryViewerProps) {
  const story = stories[activeIndex];
  const container = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  const [muted, setMuted] = useState(true);
  const { isFullscreen, toggleFullscreen } = useFullscreen();
  const { downloadStory, saving, started, downloadError } = useStoryDownload();
  const busy = saving.includes(story.id);
  const downloaded = started === story.id;
  const title = "@" + username + " · Snap " + (activeIndex + 1) + " of " + stories.length;

  const move = useCallback((next: number) => {
    if (!stories[next]) return;
    setFailed(false);
    onIndexChange(next);
  }, [stories, onIndexChange]);
  const { handleTouchStart, handleTouchEnd } = useTouchGestures({
    onSwipeLeft: () => move(activeIndex + 1),
    onSwipeRight: () => move(activeIndex - 1),
    onSwipeDown: onClose,
  });
  useEffect(() => {
    if (video.current) video.current.muted = muted;
  }, [muted, story]);

  return (
    <Dialog.Root open onOpenChange={open => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="player-backdrop" />
        <Dialog.Content className="player" ref={container} aria-describedby={undefined}
          onOpenAutoFocus={event => {
            event.preventDefault();
            opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
            container.current?.focus();
          }}
          onCloseAutoFocus={event => {
            event.preventDefault();
            opener.current?.focus();
          }}
          onEscapeKeyDown={event => {
            if (document.fullscreenElement) {
              event.preventDefault();
              toggleFullscreen(container);
            }
          }}
          onKeyDown={event => {
            if (event.altKey || event.ctrlKey || event.metaKey || event.target instanceof HTMLVideoElement) return;
            if (event.key === " " && event.target !== event.currentTarget) return;
            const player = video.current;
            switch (event.key.toLowerCase()) {
              case "arrowleft": move(activeIndex - 1); break;
              case "arrowright": move(activeIndex + 1); break;
              case "f": toggleFullscreen(container); break;
              case "m": if (player) setMuted(!player.muted); break;
              case " ":
                if (!player) return;
                if (player.paused) void player.play().catch(() => setFailed(true));
                else player.pause();
                break;
              default: return;
            }
            event.preventDefault();
          }}>
          <div className="player-head">
            {avatar && <img alt="" width="34" height="34" src={avatar} onError={event => event.currentTarget.hidden = true} />}
            <Dialog.Title aria-live="polite">
              <span>@{username}</span>
              <small>Snap {activeIndex + 1} of {stories.length}</small>
            </Dialog.Title>
            {document.fullscreenEnabled && (
              <button aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"} onClick={() => toggleFullscreen(container)}>
                {isFullscreen ? <Minimize /> : <Maximize />}
              </button>
            )}
            <Dialog.Close aria-label="Close story"><X /></Dialog.Close>
          </div>
          <div aria-hidden="true" className="position-strip">
            {stories.length <= 36
              ? stories.map((entry, i) => <span key={entry.id} className={i === activeIndex ? "current" : i < activeIndex ? "seen" : ""} />)
              : <span className="continuous"><i style={{ width: (activeIndex + 1) / stories.length * 100 + "%" }} /></span>}
          </div>
          <div className="frame" onTouchStart={event => {
            const bounds = event.currentTarget.getBoundingClientRect();
            if (video.current && event.touches[0].clientY > bounds.bottom - 80) return;
            handleTouchStart(event);
          }} onTouchEnd={handleTouchEnd}>
            {failed ? <p role="alert">Snap unavailable. Close and refresh to try again.</p>
              : story.mediaType === "video"
              ? <video key={story.mediaUrl} ref={video} src={story.mediaUrl} aria-label={title}
                  autoPlay muted={muted} controls playsInline loop onVolumeChange={e => setMuted(e.currentTarget.muted)}
                  onError={() => setFailed(true)} />
              : <img key={story.mediaUrl} src={story.mediaUrl} alt={title}
                  onClick={event => {
                    const box = event.currentTarget.getBoundingClientRect();
                    move(activeIndex + (event.clientX - box.left < box.width / 2 ? -1 : 1));
                  }}
                  onError={() => setFailed(true)} />}
          </div>
          <div className="player-foot">
            <button aria-label="Previous snap" disabled={activeIndex === 0} onClick={() => move(activeIndex - 1)}>
              <ChevronLeft />
            </button>
            <button className="primary save" aria-label="Save snap" disabled={busy || failed}
              onClick={() => { void downloadStory(story, username); }}>
              {downloaded ? <Check size={20} /> : <Download size={20} />}
              {busy ? "Saving…" : downloaded ? "Save started" : "Save snap"}
            </button>
            <button aria-label="Next snap" disabled={activeIndex === stories.length - 1} onClick={() => move(activeIndex + 1)}>
              <ChevronRight />
            </button>
          </div>
          <span role="status" className="sr-only">{busy ? "Preparing download" : downloaded ? "Download started" : ""}</span>
          {downloadError === story.id && isFullscreen && <p role="alert" className="save-error">Download failed. Refresh and try again.</p>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
