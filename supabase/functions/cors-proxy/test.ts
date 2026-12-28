import { handle } from "./index.ts";
import { extractProfile } from "./profile.ts";

const src = "https://cf-st.sc-cdn.net/snap";
const item = { id: "abc_123", kind: "image", src };
function fixture(
  items: Record<string, unknown>[] = [item],
  variant = "public",
  metadata = {},
) {
  const row = "a:T4,🌎1:" + JSON.stringify([
    { kind: "user-profile", variant },
    { variant, publicProfile: { username: "nba", title: "NBA", ...metadata } },
    { playback: { kind: "story", sequence: { items: [item] } } },
    { playback: { kind: "story", snapPathBase: "/@nba", sequence: { items } } },
  ]) + "\n";
  return [row.slice(0, 90), row.slice(90)].map((c) =>
    "<script>self.__next_f.push(" + JSON.stringify([1, c]) + ")</script>"
  ).join("");
}
function check(ok: boolean) {
  if (!ok) throw new Error("Unexpected result");
}

Deno.test("reads split chunks, ignores highlights and rejects private profiles", () => {
  const data = extractProfile(
    fixture([item, { ...item, id: "b", kind: "video" }]),
    "nba",
  );
  check(data?.stories.length === 2 && data.stories[1].mediaType === "video");
  check(extractProfile(fixture([]), "nba")?.stories.length === 0);
  check(extractProfile(fixture([item], "private"), "nba") === null);
});

Deno.test("returns an empty public profile with its photo, bio and real update time", () => {
  const data = extractProfile(
    fixture([], "public", {
      bio: "  Basketball  ",
      profilePictureUrl: src,
      lastUpdateTimestampMs: "1798419275654",
    }),
    "nba",
  );
  check(data?.avatar === src && data.bio === "Basketball");
  check(data?.updatedAtMs === 1798419275654 && !data.stories.length);
});

Deno.test("only attributes the latest snap time to its matching ID", () => {
  const postedAtMs = 1798425188722;
  const expiresAtMs = postedAtMs + 300000;
  const data = extractProfile(
    fixture(
      [
        item,
        { ...item, id: "new", expiresAtMs },
      ],
      "public",
      { activeStory: { lastSnapId: "new", postedAtMs } },
    ),
    "nba",
  );
  check(!data?.stories[0].postedAtMs);
  check(
    data?.stories[1].postedAtMs === postedAtMs &&
      data.stories[1].expiresAtMs === expiresAtMs,
  );
  const invalid = extractProfile(
    fixture([{ ...item, postedAtMs: "unknown" }], "public", {
      bio: 4,
      lastUpdateTimestampMs: "123",
    }),
    "nba",
  );
  check(
    !invalid?.bio && !invalid?.updatedAtMs && !invalid?.stories[0].postedAtMs,
  );
});

Deno.test("rejects unexpected sources, missing markup and mismatched users", () => {
  for (
    const page of [
      "<html>",
      fixture([{ ...item, src: "https://sc-cdn.net.example.org/x" }]),
      fixture().replaceAll("nba", "nfl"),
    ]
  ) {
    let rejected = false;
    try {
      extractProfile(page, "nba");
    } catch {
      rejected = true;
    }
    check(rejected);
  }
});

Deno.test("only GET by username, approved origins and a matching project key", async () => {
  const call = (
    query: string,
    key = "test",
    origin = "http://localhost:8080",
    method = "GET",
  ) =>
    handle(
      new Request("https://example.com/?" + query, {
        method,
        headers: { origin, apikey: key },
      }),
      ["test"],
      () => {
        throw new Error("unexpected network");
      },
    );
  check((await call("username=nba", "")).status === 401);
  check(
    (await call("username=nba", "test", "https://other.test")).status === 403,
  );
  const preview = "https://a1b2c3d4.snap-viewer.pages.dev";
  check(
    (await call("username=nba", "test", preview, "OPTIONS")).status === 204,
  );
  check(
    (await call("username=nba", "test", preview + ".evil.test", "OPTIONS"))
      .status === 403,
  );
  check(
    (await call("username=nba", "test", "http://localhost:8080", "POST"))
      .status === 405,
  );
  for (
    const query of [
      "url=https://www.snapchat.com",
      "username=a/b",
      "username=nba&username=nfl",
    ]
  ) {
    check((await call(query)).status === 400);
  }
});

Deno.test("fixed upstream, clean headers, cached result, refresh and response cap", async () => {
  let calls = 0;
  const get = (suffix = "", body = fixture()) =>
    handle(
      new Request("https://example.com/?username=nba" + suffix, {
        headers: { apikey: "test", Authorization: "private" },
      }),
      ["test"],
      async (url, opts) => {
        calls++;
        check(
          url === "https://www.snapchat.com/@nba" && opts?.redirect === "error",
        );
        check(
          [...new Headers(opts?.headers).keys()].join(",") ===
            "accept,user-agent",
        );
        return new Response(body, { headers: { "content-type": "text/html" } });
      },
    );
  check((await get()).status === 200);
  check((await get()).status === 200 && calls === 1);
  check((await get("&fresh=1")).status === 200 && calls === 2);
  check((await get("&fresh=1", "x".repeat(4194305))).status === 502);
});
