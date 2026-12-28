import { useCallback, useState } from "react";
import { ArrowLeft, Bookmark, RefreshCw } from "lucide-react";
import Brand from "@/components/Brand";
import ProfileLibrary from "@/components/ProfileLibrary";
import SavedSnaps from "@/components/SavedSnaps";
import { useLibrary } from "@/hooks/useLibrary";
import SearchInput from "@/components/SearchInput";
import StoryViewer from "@/components/StoryViewer";
import ThumbnailGrid from "@/components/ThumbnailGrid";
import { useSnapchatStories } from "@/hooks/useSnapchatStories";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { useWatched } from "@/hooks/useWatched";
import { normalizeUsername } from "@/utils/storyApi";

function readNames(value: unknown) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.flatMap(item => {
    const name = typeof item === "string" && normalizeUsername(item);
    return name ? [name] : [];
  }))];
}

export default function Index() {
  const [username, setUsername] = useState<string | null>(null);
  const [index, setIndex] = useState<number | null>(null);
  const [favorites, setFavorites] = useLocalStorage<string[]>("snapchat-following", [], readNames);
  const [recent, setRecent] = useLocalStorage<string[]>("snapchat-usernames", [], readNames);
  const { data, isLoading, error, refresh } = useSnapchatStories(username);
  const { watched, markWatched, clearWatched } = useWatched();
  const library = useLibrary();

  const search = useCallback((name: string) => {
    setIndex(null);
    if (name === username) refresh();
    else setUsername(name);
    setRecent(old => [name, ...old.filter(n => n !== name)].slice(0, 10));
    document.documentElement.scrollTop = 0;
  }, [username, refresh, setRecent]);

  const remove = useCallback((name: string, favorite: boolean) => {
    const update = favorite ? setFavorites : setRecent;
    update(list => list.filter(n => n !== name));
  }, [setRecent, setFavorites]);

  const close = useCallback(() => setIndex(null), []);
  const bookmarked = !!username && favorites.includes(username);
  const result = !error && data?.username === username ? data : null;
  const count = result?.stories.length ?? 0;
  const seen = username && Array.isArray(watched[username]) ? watched[username] : [];
  const updated = result?.updatedAtMs ? new Date(result.updatedAtMs) : null;

  return (
    <main className={username ? "results" : "home"}>
      <header className="masthead">
        {username ? (
          <button className="back" aria-label="Back to search" onClick={() => setUsername(null)}>
            <ArrowLeft /><Brand />
          </button>
        ) : <Brand />}
      </header>
      <div className="lookup">
        {!username && (
          <>
            <h1>Find a story</h1>
            <p>View public Snapchat stories and save the snaps you want to keep.</p>
          </>
        )}
        <SearchInput onSearch={search} compact={!!username} />
      </div>
      {username && (
        <section className="gallery" aria-label="Public stories">
          <div role="status" aria-live="polite" className={error && !isLoading ? "message" : "sr-only"}>
            {isLoading ? "Loading @" + username + "…" : error?.message ?? count + " snaps for @" + username}
          </div>
          {error && !isLoading && <button className="retry" onClick={refresh}><RefreshCw size={18} />Try again</button>}
          {isLoading && !result && (
            <div className="loading" aria-hidden="true">
              <p>Loading @{username}…</p>
              <div className="thumbnails">{[1, 2, 3, 4, 5, 6].map(i => <div key={i} />)}</div>
            </div>
          )}
          {result && (
            <>
              <div className={count ? "profile" : "profile empty-profile"}>
                {result.avatar && <img src={result.avatar} alt={count ? "" : result.displayName || username} width="50" height="50"
                  onError={event => event.currentTarget.hidden = true} key={result.avatar} />}
                <div className="profile-info">
                  <h1 dir="auto">{result.displayName || username}</h1>
                  <p>@{username}{count > 0 && " · " + count + (count === 1 ? " snap" : " snaps")}</p>
                </div>
                <button aria-label="Bookmark profile" aria-pressed={bookmarked}
                  title={bookmarked ? "Remove bookmark" : "Bookmark profile"}
                  onClick={() => bookmarked ? remove(username, true) : setFavorites(list => [username, ...list])}>
                  <Bookmark fill={bookmarked ? "currentColor" : "none"} />
                </button>
                <button aria-label="Refresh stories" title="Refresh stories" onClick={refresh} disabled={isLoading}><RefreshCw /></button>
              </div>
              {count ? <ThumbnailGrid stories={result.stories} watched={seen} onSelect={setIndex} /> :
                <div className="profile-details">
                  {result.bio && <p dir="auto">{result.bio}</p>}
                  {updated && <p>Profile updated <time dateTime={updated.toISOString()}>
                    {updated.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
                  </time></p>}
                  <p className="message">No active public stories for @{username}.</p>
                </div>}
              {index !== null && result.stories[index] && (
                <StoryViewer stories={result.stories} username={result.username} avatar={result.avatar} activeIndex={index}
                  onIndexChange={setIndex} onClose={close} onWatched={markWatched} watched={seen} owner={library.owner} />
              )}
            </>
          )}
        </section>
      )}
      <ProfileLibrary favorites={favorites} recent={recent} onSearch={search} onRemove={remove}
        watched={watched} current={result} onClearWatched={clearWatched}>
        <SavedSnaps library={library} />
      </ProfileLibrary>
    </main>
  );
}
