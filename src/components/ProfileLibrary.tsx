import { useEffect, useState, type ReactNode } from "react";
import { Bookmark, ChevronDown, History, ShieldCheck, X } from "lucide-react";
import { fetchStoriesPayload, type Story } from "@/utils/storyApi";
import type { Watched } from "@/hooks/useWatched";

interface ProfileLibraryProps {
  favorites: string[];
  recent: string[];
  watched: Watched;
  current: { username: string; stories: Story[] } | null;
  onClearWatched: () => void;
  onSearch: (username: string) => void;
  onRemove: (username: string, favorite: boolean) => void;
  children?: ReactNode;
}

export default function ProfileLibrary({ favorites, recent, watched, current, onClearWatched, onSearch, onRemove, children }: ProfileLibraryProps) {
  const [open, setOpen] = useState(false);
  const [updates, setUpdates] = useState<Map<string, Story[] | null>>(new Map());

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setUpdates(new Map());
    async function check() {
      for (const name of favorites) {
        if (controller.signal.aborted) return;
        if (current?.username === name) continue;
        const result = await fetchStoriesPayload(name, controller.signal).catch(() => null);
        if (!controller.signal.aborted) {
          setUpdates(old => new Map(old).set(name, result?.stories ?? null));
        }
      }
    }
    void check();
    return () => controller.abort();
  }, [open, favorites, current]);

  function status(name: string) {
    const stories = current?.username === name ? current.stories : updates.get(name);
    if (stories === undefined) return "Checking…";
    if (!stories) return "Unavailable";
    if (!stories.length) return "No stories";
    const seen = new Set(Array.isArray(watched[name]) ? watched[name] : []);
    const count = stories.filter(item => !seen.has(item.id)).length;
    return count ? <strong>{count} new</strong> : "All watched";
  }

  function rows(names: string[], favorite: boolean) {
    return names.map(name => (
      <div key={name} className="profile-row">
        <button onClick={() => onSearch(name)}>
          <span>@{name}</span>
          {favorite && open && <small aria-live="polite">{status(name)}</small>}
        </button>
        <button aria-label={(favorite ? "Unbookmark @" : "Remove @") + name}
          onClick={() => onRemove(name, favorite)}>
          {favorite ? <Bookmark size={18} fill="currentColor" /> : <X size={18} />}
        </button>
      </div>
    ));
  }

  return (
    <footer className="library" aria-label="Profile and library">
      {favorites.length > 0 && (
        <details key="bookmarks" onToggle={event => setOpen(event.currentTarget.open)}>
          <summary><Bookmark />Bookmarks<ChevronDown /></summary>
          {rows(favorites, true)}
        </details>
      )}
      {children}
      <details>
        <summary><History />Recent searches<ChevronDown /></summary>
        {recent.length > 0 ? rows(recent, false) : <p>Profiles you search for will appear here.</p>}
        {Object.keys(watched).length > 0 && <button className="clear-watched" onClick={onClearWatched}>Clear watched history</button>}
      </details>
      <details>
        <summary><ShieldCheck />Privacy and downloads<ChevronDown /></summary>
        <p>Searches go through Supabase to Snapchat. Opening Bookmarks checks those profiles for new snaps. Snapchat serves media directly and can see your IP address.</p>
        <p>Searches, bookmarks and watched history stay in this browser. Clear watched history under Recent searches.</p>
        <p>The download icon saves to your device when signed out. When signed in, it saves to your private Supabase library. Open a saved snap to download a device copy.</p>
        <p>Only save content you have permission to keep.</p>
        <p>SnapViewer is independent of Snap Inc.</p>
      </details>
    </footer>
  );
}
