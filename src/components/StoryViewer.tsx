import { useCallback, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Check, Download, Maximize, Minimize, Play, Proportions, Volume2, VolumeX, X } from "lucide-react";
import { useStoryDownload } from "@/hooks/useStoryDownload";
import { useFullscreen } from "@/hooks/useFullscreen";
import { useTouchGestures } from "@/hooks/useTouchGestures";
import { usePlayback } from "@/hooks/usePlayback";
import StoryTime from "@/components/StoryTime";
import type { Story } from "@/utils/storyApi";
import "./StoryViewer.css";

interface StoryViewerProps {
  stories: Story[];
  username: string;
  avatar?: string;
  activeIndex: number;
  onIndexChange: (index: number) => void;
  onClose: () => void;
  watched: string[];
  onWatched: (name: string, stories: Story[], id: string) => void;
  owner?: string;
}

export default function StoryViewer({ stories, username, avatar, activeIndex, onIndexChange, onClose, watched, onWatched, owner }: StoryViewerProps) {
  const story = stories[activeIndex];
  const container = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const [fit, setFit] = useState(false);
  const { isFullscreen, toggleFullscreen } = useFullscreen();
  const { downloadStory, saving, started, downloadError } = useStoryDownload();
  const busy = saving.includes(story.id);
  const saved = started?.id === story.id;
  const title = "@" + username + " · Snap " + (activeIndex + 1) + " of " + stories.length;
  const next = useCallback(() => {
    if (activeIndex + 1 < stories.length) onIndexChange(activeIndex + 1);
  }, [activeIndex, stories, onIndexChange]);
  const previous = useCallback(() => {
    if (activeIndex > 0) onIndexChange(activeIndex - 1);
  }, [activeIndex, onIndexChange]);
  const mark = useCallback(() => onWatched(username, stories, story.id), [username, stories, story.id, onWatched]);
  const { holding, listeners } = useTouchGestures({
    container, onSwipeLeft: next, onSwipeRight: previous, onSwipeDown: onClose,
  });
  const { video, failed, paused, muted, onReady, onError, onTimeUpdate, progress, togglePause, toggleMute } = usePlayback(story, holding, mark);
  const isVideo = story.mediaType === "video";
  const showProgress = stories.length <= 36;
  const filled = showProgress ? progress : (activeIndex + progress) / stories.length;

  return (
    <Dialog.Root open onOpenChange={open => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay />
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
            if (event.altKey || event.ctrlKey || event.metaKey) return;
            if (event.key === " " && event.target !== event.currentTarget) return;
            switch (event.key.toLowerCase()) {
              case "arrowleft": previous(); break;
              case "arrowright": next(); break;
              case "f": toggleFullscreen(container); break;
              case "m": if (isVideo) toggleMute(); break;
              case " ": togglePause(); break;
              default: return;
            }
            event.preventDefault();
          }}>
          <div className={fit ? "frame fit" : "frame"} {...listeners}>
            {failed ? <p role="alert">Snap unavailable. Close and refresh to try again.</p>
              : isVideo
              ? <video key={story.id} ref={video} src={story.mediaUrl} aria-label={title} muted={muted} playsInline
                  onPlaying={onReady} onTimeUpdate={onTimeUpdate} onEnded={next} onError={onError} />
              : <img key={story.id} src={story.mediaUrl} alt={title} onLoad={onReady} onError={onError} />}
            <button className="tap-zone left" aria-label="Previous snap" aria-disabled={activeIndex === 0} onClick={previous} />
            <button className="tap-zone right" aria-label="Next snap" aria-disabled={activeIndex === stories.length - 1} onClick={next} />
            {isVideo && !failed && (paused || progress >= 1) &&
              <button className="resume" aria-label="Play" onClick={togglePause}><Play fill="currentColor" /></button>}
          </div>
          <div className="player-top">
            <div aria-hidden="true" className="position-strip">
              {(showProgress ? stories : [story]).map((entry, i) => (
                <span key={entry.id} className={watched.includes(entry.id) && i !== activeIndex && showProgress ? "seen" : ""}>
                  {(!showProgress || i === activeIndex) && <i style={{ width: filled * 100 + "%" }} />}
                </span>
              ))}
            </div>
            <div className="player-head">
              {avatar && <img alt="" width="36" height="36" src={avatar} onError={event => event.currentTarget.hidden = true} />}
              <Dialog.Title aria-live="polite">
                <span>@{username}</span>
                <small>Snap {activeIndex + 1} of {stories.length}<StoryTime key={story.id} story={story} /></small>
              </Dialog.Title>
              {isVideo && <button aria-label={muted ? "Unmute" : "Mute"} disabled={failed} onClick={toggleMute}>
                {muted ? <VolumeX /> : <Volume2 />}
              </button>}
              <button aria-label={fit ? "Fill screen" : "Fit entire snap"} title={fit ? "Fill screen" : "Fit entire snap"}
                onClick={() => setFit(!fit)}><Proportions /></button>
              {document.fullscreenEnabled && (
                <button aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"} onClick={() => toggleFullscreen(container)}>
                  {isFullscreen ? <Minimize /> : <Maximize />}
                </button>
              )}
              <Dialog.Close aria-label="Close story"><X /></Dialog.Close>
            </div>
          </div>
          <div className="player-bottom">
            {downloadError?.id === story.id && <p role="alert">{downloadError.message}</p>}
            <button className="save" aria-label={owner ? "Save to private library" : "Download to device"}
              aria-busy={busy} disabled={busy || failed} onClick={() => { void downloadStory(story, username, owner); }}>
              {saved ? <Check /> : <Download />}
            </button>
            <span role="status" className="sr-only">{busy ? "Preparing snap" : saved && (started.cloud ? "Saved to library" : "Download started")}</span>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
