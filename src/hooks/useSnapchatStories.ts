import { useCallback, useEffect, useRef } from "react";
import useSWR from "swr";
import { fetchStoriesPayload } from "@/utils/storyApi";

export function useSnapchatStories(username: string | null) {
  const request = useRef<AbortController | null>(null);
  const refreshFor = useRef<string | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  const load = useCallback((name: string) => {
    const fresh = refreshFor.current === name;
    refreshFor.current = null;
    request.current?.abort();
    request.current = new AbortController();
    return fetchStoriesPayload(name, request.current.signal, fresh);
  }, []);

  const { data, error, isValidating, mutate } = useSWR(
    username ? ["stories", username] as const : null,
    ([, name]) => load(name),
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      shouldRetryOnError: false,
      dedupingInterval: 0,
    },
  );
  const refresh = useCallback(() => {
    if (username && !isValidating) {
      refreshFor.current = username;
      void mutate();
    }
  }, [username, isValidating, mutate]);
  return { data, error: error as Error | undefined, isLoading: isValidating, refresh };
}
