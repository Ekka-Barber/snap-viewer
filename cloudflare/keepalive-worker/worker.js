// The viewer no longer needs database access. Check service health only.
export default {
  async scheduled(_event, env) {
    const response = await fetch(new URL("/auth/v1/health", env.SUPABASE_URL), {
      headers: { apikey: env.SUPABASE_ANON_KEY },
      signal: AbortSignal.timeout(15000),
    });
    await response.body?.cancel();
    if (!response.ok) throw new Error("Supabase health check failed (" + response.status + ")");
    console.log(JSON.stringify({ type: "keepalive", status: response.status }));
  },
};
