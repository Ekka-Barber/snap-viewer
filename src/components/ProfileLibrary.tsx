import { Bookmark, ChevronDown, History, ShieldCheck, X } from "lucide-react";

interface ProfileLibraryProps {
  favorites: string[];
  recent: string[];
  onSearch: (username: string) => void;
  onRemove: (username: string, favorite: boolean) => void;
}

export default function ProfileLibrary({ favorites, recent, onSearch, onRemove }: ProfileLibraryProps) {
  function rows(names: string[], favorite: boolean) {
    return names.map(name => (
      <div key={name} className="profile-row">
        <button onClick={() => onSearch(name)}>@{name}</button>
        <button aria-label={(favorite ? "Unbookmark @" : "Remove @") + name}
          onClick={() => onRemove(name, favorite)}>
          {favorite ? <Bookmark size={18} fill="currentColor" /> : <X size={18} />}
        </button>
      </div>
    ));
  }

  return (
    <footer className="library" aria-label="On this device">
      {favorites.length > 0 && (
        <details>
          <summary><Bookmark />Bookmarks<ChevronDown /></summary>
          {rows(favorites, true)}
        </details>
      )}
      <details>
        <summary><History />Recent searches<ChevronDown /></summary>
        {recent.length > 0 ? rows(recent, false) : <p>Profiles you search for will appear here.</p>}
      </details>
      <details>
        <summary><ShieldCheck />Privacy and downloads<ChevronDown /></summary>
        <p>Searches go through Supabase to Snapchat. Snapchat serves media directly and can see your IP address.</p>
        <p>Recent searches and bookmarks stay in this browser. Remove a search with its close button or tap a bookmark to remove it.</p>
        <p>Downloads go to your device. SnapViewer makes no cloud copy. Only save content you have permission to keep.</p>
        <p>SnapViewer is independent of Snap Inc.</p>
      </details>
    </footer>
  );
}
