import { useCallback } from "react";
import { z } from "zod";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import type { Story } from "@/utils/storyApi";

const history = z.record(z.string().regex(/^[a-z0-9][a-z0-9._-]{0,29}$/),
  z.array(z.string().regex(/^[\w-]{1,256}$/)).max(500));
export type Watched = z.infer<typeof history>;

export function useWatched() {
  const [watched, setWatched] = useLocalStorage<Watched>("snapchat-watched", {},
    value => history.safeParse(value).data ?? {});

  const markWatched = useCallback((name: string, stories: Story[], id: string) => {
    setWatched(old => {
      const previous = Array.isArray(old[name]) ? old[name] : [];
      if (previous.includes(id)) return old;
      const seen = new Set([...previous, id]);
      const ids = stories.filter(story => seen.has(story.id)).map(story => story.id);
      const recent = Object.entries(old).filter(([key]) => key !== name).slice(-49);
      return { ...Object.fromEntries(recent), [name]: ids };
    });
  }, [setWatched]);
  const clearWatched = useCallback(() => setWatched({}), [setWatched]);
  return { watched, markWatched, clearWatched };
}
