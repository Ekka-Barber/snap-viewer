import { extractProfile } from "./profile.ts";

const origins = new Set([
  "https://snap-viewer.alazizi-255.workers.dev",
  "http://localhost:8080",
  "http://127.0.0.1:8080",
  "http://localhost:4173",
  "http://127.0.0.1:4173",
]);
// Preview deployments live on <id>-snap-viewer.alazizi-255.workers.dev.
const previewOrigin =
  /^https:\/\/[a-z0-9]+-snap-viewer\.alazizi-255\.workers\.dev$/;
const maxBytes = 4 * 1024 * 1024;
const cache = new Map<string, { until: number; json: string }>();
let resetAt = 0;
let requests = 0;

async function readPage(response: Response) {
  const reader = response.body?.getReader();
  if (
    !reader || !response.headers.get("content-type")?.startsWith("text/html")
  ) {
    throw new Error("Unexpected response");
  }
  let size = 0;
  let html = "";
  const decoder = new TextDecoder();
  while (true) {
    const { value, done } = await reader.read();
    if (done) return html + decoder.decode();
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      throw new Error("Oversize profile");
    }
    html += decoder.decode(value, { stream: true });
  }
}

export async function handle(req: Request, keys: string[], upstream = fetch) {
  const origin = req.headers.get("origin");
  if (origin && !origins.has(origin) && !previewOrigin.test(origin)) {
    return new Response(null, { status: 403 });
  }
  const headers = {
    "Access-Control-Allow-Origin": origin ??
      "https://snap-viewer.alazizi-255.workers.dev",
    "Access-Control-Allow-Headers": "apikey, cache-control, pragma",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Vary": "Origin",
    "Cache-Control": "no-store",
    "Content-Type": "application/json",
    "X-Content-Type-Options": "nosniff",
  };
  const reply = (status: number, json = "{}") =>
    new Response(json, { status, headers });
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers });
  }
  if (req.method !== "GET") return reply(405);
  const key = req.headers.get("apikey");
  if (!key || !keys.includes(key)) return reply(401);

  const params = new URL(req.url).searchParams;
  const name = params.get("username")?.toLowerCase();
  if (
    !name || !/^[a-z0-9][a-z0-9._-]{0,29}$/.test(name) ||
    params.getAll("username").length !== 1 ||
    [...params.keys()].some((k) => k !== "username" && k !== "fresh")
  ) {
    return reply(400);
  }
  const now = Date.now();
  const saved = cache.get(name);
  if (saved && saved.until > now && params.get("fresh") !== "1") {
    return reply(200, saved.json);
  }

  // Local to this warm isolate. Bound upstream work even when a caller requests a refresh.
  if (now >= resetAt) {
    resetAt = now + 60_000;
    requests = 0;
  }
  if (++requests > 30) return reply(429);
  const signal = AbortSignal.timeout(10_000);
  try {
    const response = await upstream("https://www.snapchat.com/@" + name, {
      redirect: "error",
      headers: {
        "User-Agent": "SnapViewer/1.0 (public story viewer)",
        Accept: "text/html",
      },
      signal,
    });
    if (!response.ok) {
      await response.body?.cancel();
      if (response.status === 404) cache.delete(name);
      return reply(
        [403, 404, 429].includes(response.status) ? response.status : 502,
      );
    }
    const profile = extractProfile(await readPage(response), name);
    if (!profile) {
      cache.delete(name);
      return reply(404);
    }
    const json = JSON.stringify(profile);
    if (cache.size >= 40) cache.delete(cache.keys().next().value!);
    cache.set(name, { until: now + 300_000, json });
    return reply(200, json);
  } catch {
    return reply(signal.aborted ? 504 : 502);
  }
}

if (import.meta.main) {
  const keys = Object.values<string>(
    JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") ?? "{}"),
  );
  Deno.serve((req) => handle(req, keys));
}
