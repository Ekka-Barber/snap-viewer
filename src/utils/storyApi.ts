import { z } from "zod";

const username = z.string().regex(/^[a-z0-9][a-z0-9._-]{0,29}$/);
const media = z.string().max(8192).regex(/^https:\/\/(?:[a-z0-9-]+\.)+sc-cdn\.net\//i).url();
const timestamp = z.int().min(1e12).lt(1e13).optional();
const profile = z.object({
  username,
  displayName: z.string().max(120),
  avatar: media.optional(),
  bio: z.string().max(500).optional(),
  updatedAtMs: timestamp,
  stories: z.array(z.object({
    id: z.string().regex(/^[\w-]{1,256}$/),
    mediaUrl: media,
    mediaType: z.enum(["video", "image"]),
    postedAtMs: timestamp,
    expiresAtMs: timestamp,
  })).max(500),
});
export type Story = z.infer<typeof profile>["stories"][number];

export function normalizeUsername(input: string) {
  const text = input.trim().toLowerCase();
  const link = text.match(/^https:\/\/(?:(?:www|story)\.)?snapchat\.com\/(?:@|add\/)([\w.-]+)\/?(?:[?#].*)?$/);
  return username.safeParse(link?.[1] ?? text.replace(/^@/, "")).data;
}

export async function fetchStoriesPayload(name: string, signal: AbortSignal, fresh = false) {
  const base = import.meta.env.VITE_SUPABASE_URL;
  const apikey = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!base || !apikey) throw new Error("Story search is not configured.");
  const url = new URL("/functions/v1/cors-proxy", base);
  url.searchParams.set("username", username.parse(name));
  if (fresh) url.searchParams.set("fresh", "1");
  const timeout = AbortSignal.timeout(15_000);
  try {
    const response = await fetch(url, {
      signal: AbortSignal.any([signal, timeout]),
      headers: { apikey },
      credentials: "omit",
      redirect: "error",
    });
    if (response.status === 404) throw new Error("No public profile found for @" + name + ".");
    if (response.status === 429) throw new Error("Too many searches. Try again in a minute.");
    if (response.status === 504) throw new Error("Snapchat took too long to respond.");
    if (!response.ok) throw new Error("Unable to load public stories right now.");
    const result = profile.safeParse(await response.json());
    if (!result.success || result.data.username !== name) throw new Error("Unexpected profile data.");
    return result.data;
  } catch (error) {
    if (signal.aborted) throw error;
    if (timeout.aborted) throw new Error("Story search timed out.");
    if (error instanceof TypeError) throw new Error("Cannot connect. Check your connection and try again.");
    throw error;
  }
}
