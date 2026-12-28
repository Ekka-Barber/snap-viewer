import { useEffect, useState } from "react";
import useSWR from "swr";
import { hasLibrary, hasStoredSession, libraryAuth } from "@/utils/snapLibrary";
import { logger } from "@/utils/logger";

export function useLibrary() {
  const [user, setUser] = useState<string>();
  const [active, setActive] = useState(hasStoredSession);
  const [problem, setProblem] = useState("");
  useEffect(() => {
    if (!active || !import.meta.env.VITE_SUPABASE_URL || !import.meta.env.VITE_SUPABASE_ANON_KEY) return;
    let closed = false;
    let unsubscribe: (() => void) | undefined;
    void libraryAuth().then(auth => {
      if (closed) return;
      const { data } = auth.onAuthStateChange((_, session) => {
        setUser(session?.user.id);
        setProblem("");
      });
      unsubscribe = () => data.subscription.unsubscribe();
    }).catch(() => {
      logger.error("Library sign-in unavailable");
      setProblem("Sign-in unavailable. Reload and try again.");
    });
    return () => {
      closed = true;
      unsubscribe?.();
    };
  }, [active]);

  const { data: allowed, error, isLoading } = useSWR(user ? ["library-owner", user] : null,
    ([, id]) => hasLibrary(id), { shouldRetryOnError: false });

  async function signOut() {
    try {
      const auth = await libraryAuth();
      const { error } = await auth.signOut({ scope: "local" });
      if (error) throw error;
    } catch {
      logger.error("Library sign-out failed");
      setProblem("Could not sign out. Check your connection and try again.");
    }
  }
  return { user, owner: allowed ? user : undefined, signOut, isLoading, setActive,
    problem: problem || (error ? "Could not check access. Refresh and try again."
      : user && allowed === false ? "This account does not have library access." : "") };
}
