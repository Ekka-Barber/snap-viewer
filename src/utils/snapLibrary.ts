import type { AuthClient } from "@supabase/auth-js";
import { z } from "zod";

const base = import.meta.env.VITE_SUPABASE_URL;
const apikey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const bucket = "/storage/v1/object/";
const storageKey = "snapviewer-auth-" + (base ? new URL(base).hostname : "");
let client: Promise<InstanceType<typeof AuthClient>> | undefined;

export function hasStoredSession() {
  try {
    return !!localStorage.getItem(storageKey) || new URLSearchParams(location.search).has("code");
  } catch {
    return false;
  }
}

export function libraryAuth() {
  if (!base || !apikey) throw new Error("Sign-in is not configured.");
  return client ??= import("@supabase/auth-js").then(({ AuthClient }) => new AuthClient({
    url: base + "/auth/v1", headers: { apikey }, flowType: "pkce",
    storageKey,
  }));
}

export async function verifyEmail(email: string, input: string) {
  const token = input.trim();
  if (/^\d{6,10}$/.test(token)) {
    return (await libraryAuth()).verifyOtp({ email, token, type: "email" });
  }
  const link = new URL(token);
  const hash = link.searchParams.get("token");
  if (link.origin !== new URL(base).origin || link.pathname !== "/auth/v1/verify" ||
      !hash || !["signup", "magiclink", "email"].includes(link.searchParams.get("type") ?? "")) {
    throw new Error("Invalid sign-in link");
  }
  return (await libraryAuth()).verifyOtp({ token_hash: hash, type: "email" });
}

async function request(owner: string, path: string, init: RequestInit = {}) {
  const { data: { session } } = await (await libraryAuth()).getSession();
  if (!session || session.user.id !== owner) throw new Error("Sign in again.");
  return fetch(base + path, {
    ...init, signal: init.signal ?? AbortSignal.timeout(60000), cache: "no-store",
    credentials: "omit", redirect: "error",
    headers: { apikey, Authorization: "Bearer " + session.access_token, ...init.headers },
  });
}

export async function hasLibrary(owner: string) {
  const res = await request(owner, "/rest/v1/snap_library_owners?select=email&limit=1");
  if (!res.ok) throw new Error("Library unavailable");
  return z.array(z.object({ email: z.string() })).parse(await res.json()).length === 1;
}

const filename = z.string().regex(/^[a-z0-9][a-z0-9._-]{0,29}\.[\w-]{1,256}\.(jpg|webp|png|mp4)$/);
const entries = z.array(z.object({ name: filename, created_at: z.iso.datetime({ offset: true }) }));
export const pageSize = 24;

export async function listSnaps(owner: string, offset: number) {
  const res = await request(owner, bucket + "list/snap-library", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prefix: owner + "/", limit: pageSize + 1, offset, sortBy: { column: "created_at", order: "desc" } }),
  });
  if (!res.ok) throw new Error("Library unavailable");
  return entries.parse(await res.json());
}

export async function saveSnap(owner: string, name: string, file: Blob) {
  if (file.size > 52428800) throw new Error("Too large");
  const res = await request(owner, bucket + "snap-library/" + owner + "/" + filename.parse(name), {
    method: "POST", headers: { "Content-Type": file.type, "x-upsert": "false" }, body: file,
  });
  if (res.ok) return;
  const error = z.object({ error: z.string().optional(), code: z.string().optional() }).parse(await res.json());
  if (error.error !== "Duplicate" && error.code !== "KeyAlreadyExists") throw new Error("Upload failed");
}

export async function readSnap(owner: string, name: string, signal: AbortSignal) {
  const res = await request(owner, bucket + "authenticated/snap-library/" + owner + "/" + filename.parse(name), {
    signal: AbortSignal.any([signal, AbortSignal.timeout(60000)]),
  });
  if (!res.ok) throw new Error("Load failed");
  const file = await res.blob();
  if (!file.size || !["image/jpeg", "image/png", "image/webp", "video/mp4"].includes(file.type)) throw new Error("Unexpected media");
  return file;
}
