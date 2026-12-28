function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function media(url: unknown) {
  if (typeof url !== "string" || url.length > 8192) return;
  if (/^https:\/\/(?:[a-z0-9-]+\.)+sc-cdn\.net\//i.test(url)) return url;
}

function timestamp(value: unknown) {
  if (typeof value === "string" && /^\d{13}$/.test(value)) {
    value = Number(value);
  }
  if (
    typeof value === "number" && Number.isSafeInteger(value) &&
    value >= 1e12 && value < 1e13
  ) return value;
}

function story(item: unknown, active: unknown) {
  if (
    !record(item) || typeof item.id !== "string" ||
    !/^[\w-]{1,256}$/.test(item.id)
  ) return;
  const mediaUrl = media(item.src);
  if (mediaUrl && (item.kind === "image" || item.kind === "video")) {
    const latest = record(active) && active.lastSnapId === item.id
      ? active
      : undefined;
    const postedAtMs = timestamp(item.postedAtMs) ??
      timestamp(latest?.postedAtMs);
    const expiresAtMs = timestamp(item.expiresAtMs) ??
      timestamp(latest?.expiresAtMs);
    return {
      id: item.id,
      mediaType: item.kind,
      mediaUrl,
      postedAtMs,
      expiresAtMs: expiresAtMs && (!postedAtMs || expiresAtMs > postedAtMs)
        ? expiresAtMs
        : undefined,
    };
  }
}

// Flight text records are byte-counted and can run into the next JSON row.
function* rows(payload: string) {
  const bytes = new TextEncoder().encode(payload);
  const decoder = new TextDecoder();
  for (let start = 0; start < bytes.length;) {
    const header = decoder.decode(bytes.subarray(start, start + 32)).match(
      /^[\da-f]+:T([\da-f]+),/i,
    );
    if (header) {
      start += header[0].length + parseInt(header[1], 16);
      continue;
    }
    const end = bytes.indexOf(10, start);
    yield decoder.decode(bytes.subarray(start, end < 0 ? bytes.length : end));
    if (end < 0) break;
    start = end + 1;
  }
}

export function extractProfile(html: string, username: string) {
  // Flight splits JSON across scripts. Decode the string chunks without running page code.
  const chunks = [];
  for (
    const match of html.matchAll(
      /self\.__next_f\.push\((\[1,"(?:[^"\\]|\\.)*"\])\)/g,
    )
  ) {
    const chunk: unknown = JSON.parse(match[1]);
    if (Array.isArray(chunk) && typeof chunk[1] === "string") {
      chunks.push(chunk[1]);
    }
  }

  const profiles: Record<string, unknown>[] = [];
  const sequences: unknown[][] = [];
  let privateProfile = false;
  for (const row of rows(chunks.join(""))) {
    if (!/^[a-f0-9]+:[[{]/i.test(row)) continue;
    if (
      !row.includes('"publicProfile"') && !row.includes('"snapPathBase"') &&
      !row.includes('"variant"')
    ) continue;
    JSON.parse(row.slice(row.indexOf(":") + 1), (_, value: unknown) => {
      if (!record(value)) return value;
      if (value.kind === "user-profile" && value.variant === "private") {
        privateProfile = true;
      }
      if (
        value.variant === "public" && record(value.publicProfile) &&
        String(value.publicProfile.username).toLowerCase() === username
      ) {
        profiles.push(value.publicProfile);
      }
      // Highlight sequences also use kind "story", but have no profile path.
      if (
        value.kind === "story" &&
        String(value.snapPathBase).toLowerCase() === "/@" + username &&
        record(value.sequence) && Array.isArray(value.sequence.items)
      ) {
        sequences.push(value.sequence.items);
      }
      return value;
    });
  }
  if (privateProfile) return null;
  const profile = profiles[0];
  if (!profile) throw new Error("Unknown profile format");
  const items = sequences[0] ?? [];
  const stories = items.map((item) => story(item, profile.activeStory)).filter((
    item,
  ) => item !== undefined);
  if (
    items.length > 500 || stories.length !== items.length ||
    (profile.activeStory && !stories.length)
  ) {
    throw new Error("Invalid story sequence");
  }
  return {
    username,
    displayName: typeof profile.title === "string"
      ? profile.title.slice(0, 120)
      : username,
    avatar: media(profile.profilePictureUrl) ??
      media(profile.squareHeroImageUrl),
    bio: typeof profile.bio === "string"
      ? profile.bio.trim().slice(0, 500) || undefined
      : undefined,
    updatedAtMs: timestamp(profile.lastUpdateTimestampMs),
    stories,
  };
}
