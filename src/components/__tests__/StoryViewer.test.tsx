import { act, render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SWRConfig } from "swr";
import Index from "@/pages/Index";
import { normalizeUsername } from "@/utils/storyApi";
import { toast } from "sonner";

vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

function profile(username: string) {
  return Response.json({
    username, displayName: username.toUpperCase(),
    stories: [1, 2].map(i => ({
      id: "snap" + i, mediaType: "image", mediaUrl: "https://cf-st.sc-cdn.net/" + username + "/" + i,
    })),
  });
}

function setup() {
  const network = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", network);
  vi.stubEnv("VITE_SUPABASE_URL", "https://test.supabase.co");
  vi.stubEnv("VITE_SUPABASE_ANON_KEY", "test");
  render(<SWRConfig value={{ provider: () => new Map() }}><Index /></SWRConfig>);
  return network;
}

function search(value: string) {
  fireEvent.change(screen.getByRole("textbox"), { target: { value } });
  fireEvent.click(screen.getByRole("button", { name: "Search" }));
}

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("public story viewer", () => {
  it("shows public profile details even without snaps", async () => {
    setup().mockResolvedValueOnce(Response.json({
      username: "nba", displayName: "NBA", avatar: "https://cf-st.sc-cdn.net/avatar",
      updatedAtMs: 1798425188722, bio: "Basketball", stories: [],
    }));
    search("nba");
    expect(await screen.findByText("Basketball")).toBeVisible();
    expect(screen.getByText(/Profile updated/)).toBeVisible();
    expect(screen.getByAltText("NBA")).toHaveAttribute("src", "https://cf-st.sc-cdn.net/avatar");
    expect(screen.getByText(/No active public stories/)).toBeVisible();
  });

  it("waits for a tap on photos and remembers only viewed snaps across visits", async () => {
    setup().mockResolvedValueOnce(profile("nba"));
    search("nba");
    fireEvent.click(await screen.findByLabelText("Open image 1"));
    vi.useFakeTimers();
    act(() => vi.advanceTimersByTime(10000));
    expect(screen.getByRole("dialog")).toHaveTextContent("Snap 1 of 2");
    fireEvent.load(screen.getByRole("img"));
    act(() => vi.advanceTimersByTime(60000));
    expect(screen.getByRole("dialog")).toHaveTextContent("Snap 1 of 2");
    expect(screen.queryByText("Save snap")).toBeNull();
    fireEvent.click(screen.getByLabelText("Next snap"));
    expect(screen.getByRole("dialog")).toHaveTextContent("Snap 2 of 2");
    vi.useRealTimers();
    cleanup();
    setup().mockResolvedValueOnce(profile("nba"));
    search("nba");
    expect(await screen.findByLabelText("Open image 1, watched")).toBeVisible();
    expect(screen.getByLabelText("Open image 2")).toBeVisible();
  });

  it("advances after a video ends and leaves the last snap open", async () => {
    vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
    const now = Date.now();
    setup().mockResolvedValueOnce(Response.json({
      username: "nba", displayName: "NBA", stories: ["one", "two"].map(id => ({
        id, mediaType: "video", mediaUrl: "https://cf-st.sc-cdn.net/" + id,
        postedAtMs: now - 3600000, expiresAtMs: now + 7200000,
      })),
    }));
    search("nba");
    fireEvent.click(await screen.findByLabelText("Open video 1"));
    expect(screen.getByRole("dialog")).toHaveTextContent(/1h ago.*2h left/);
    fireEvent.ended(screen.getByLabelText("@nba · Snap 1 of 2"));
    fireEvent.ended(screen.getByLabelText("@nba · Snap 2 of 2"));
    expect(screen.getByRole("dialog")).toHaveTextContent("Snap 2 of 2");
  });

  it("pauses during a hold and resumes without advancing on release", async () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
    const pause = vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
    setup().mockResolvedValueOnce(Response.json({
      username: "nba", displayName: "NBA", stories: ["one", "two"].map(id => ({
        id, mediaType: "video", mediaUrl: "https://cf-st.sc-cdn.net/" + id,
      })),
    }));
    search("nba");
    fireEvent.click(await screen.findByLabelText("Open video 1"));
    const target = screen.getByLabelText("Next snap");
    const point = { isPrimary: true, pointerType: "touch", button: 0, clientX: 200, clientY: 250 };
    vi.useFakeTimers();
    fireEvent.pointerDown(target, point);
    act(() => vi.advanceTimersByTime(300));
    expect(pause).toHaveBeenCalledTimes(1);
    fireEvent.pointerUp(target, point);
    fireEvent.click(target, { detail: 1 });
    expect(screen.getByRole("dialog")).toHaveTextContent("Snap 1 of 2");
    expect(play).toHaveBeenCalledTimes(2);
  });

  it("checks bookmarks on expansion and counts only unwatched snaps", async () => {
    localStorage.setItem("snapchat-following", '["nba"]');
    localStorage.setItem("snapchat-watched", '{"nba":["snap1"]}');
    const network = setup().mockResolvedValueOnce(profile("nba"));
    expect(network).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Bookmarks"));
    expect(await screen.findByText("1 new")).toBeVisible();
    expect(network).toHaveBeenCalledTimes(1);
  });

  it("normalizes profile links and prevents arbitrary targets", () => {
    expect(normalizeUsername(" @NBA ")).toBe("nba");
    expect(normalizeUsername("https://www.snapchat.com/add/Example?share=1")).toBe("example");
    for (const input of ["a/b", "https://snapchat.com.example/@nba", "@@user", "x?y", "a".repeat(31)]) {
      expect(normalizeUsername(input)).toBeUndefined();
    }
    localStorage.setItem("snapchat-usernames", '{"oops":1}');
    const network = setup();
    search("a/b");
    expect(screen.getByRole("alert")).toBeVisible();
    expect(network).not.toHaveBeenCalled();
  });

  it("fetches once per submit, cancels stale requests and keeps profiles separate", async () => {
    let complete!: (response: Response) => void;
    const network = setup()
      .mockReturnValueOnce(new Promise(resolve => { complete = resolve; }))
      .mockResolvedValueOnce(profile("second"));
    search("first");
    search("second");
    await screen.findByText("SECOND");
    expect(network.mock.calls[0][1]?.signal?.aborted).toBe(true);
    complete(profile("first"));
    expect(network).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByLabelText("Open image 1"));
    expect(screen.getByRole("img")).toHaveAttribute("src", "https://cf-st.sc-cdn.net/second/1");
    expect(screen.queryByText("FIRST")).toBeNull();
  });

  it("retries explicitly and reports a failed refresh", async () => {
    const network = setup()
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(profile("nba"))
      .mockResolvedValueOnce(new Response(null, { status: 429 }));
    search("nba");
    fireEvent.click(await screen.findByText("Try again"));
    await screen.findByText("NBA");
    expect(String(network.mock.calls[1][0])).toContain("fresh=1");
    fireEvent.click(screen.getByLabelText("Refresh stories"));
    await screen.findByText(/Too many searches/);
    expect(screen.queryByText("NBA")).toBeNull();
    expect(network).toHaveBeenCalledTimes(3);
  });

  it("scopes shortcuts, supports previous and next, restores focus and saves one selected snap", async () => {
    const network = setup().mockResolvedValueOnce(profile("nba"))
      .mockResolvedValueOnce(new Response("image", { headers: { "Content-Type": "image/jpeg" } }));
    URL.createObjectURL = vi.fn(() => "blob:download");
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    search("nba");
    const open = await screen.findByLabelText("Open image 1");
    open.focus();
    fireEvent.click(open);
    const dialog = screen.getByRole("dialog");
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(dialog).toHaveTextContent("Snap 1 of 2");
    fireEvent.keyDown(dialog, { key: "ArrowRight" });
    expect(dialog).toHaveTextContent("Snap 2 of 2");
    fireEvent.click(screen.getByLabelText("Download to device"));
    await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
    expect(network).toHaveBeenCalledTimes(2);
    expect(await screen.findByText("Download started")).toBeInTheDocument();
    expect(network.mock.calls[1][0]).toBe("https://cf-st.sc-cdn.net/nba/2");
    expect((click.mock.instances[0] as unknown as HTMLAnchorElement).download).toBe("nba_snap2.jpg");
    fireEvent.click(screen.getByLabelText("Previous snap"));
    expect(dialog).toHaveTextContent("Snap 1 of 2");
    fireEvent.click(screen.getByLabelText("Close story"));
    await waitFor(() => expect(open).toHaveFocus());
  });

  it("swipes down to close without changing the selection", async () => {
    setup().mockResolvedValueOnce(profile("nba"));
    search("nba");
    fireEvent.click(await screen.findByLabelText("Open image 1"));
    const image = screen.getByRole("img");
    const point = { pointerId: 1, pointerType: "touch", isPrimary: true, clientX: 80, button: 0 };
    fireEvent.pointerDown(image, { ...point, clientY: 50 });
    fireEvent.pointerMove(image, { ...point, clientY: 180 });
    expect(screen.getByRole("dialog")).toHaveStyle({ transform: "translateY(130px)" });
    fireEvent.pointerUp(image, { ...point, clientY: 210 });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("rejects another profile and media outside the Snapchat CDN", async () => {
    setup().mockResolvedValueOnce(profile("other")).mockResolvedValueOnce(Response.json({
      username: "nba", displayName: "NBA",
      stories: [{ id: "test", mediaType: "image", mediaUrl: "https://cf-st.sc-cdn.net.invalid/test" }],
    }));
    search("nba");
    await screen.findByText("Unexpected profile data.");
    fireEvent.click(screen.getByText("Try again"));
    await screen.findByText("Try again");
    expect(screen.queryByLabelText("Open image 1")).toBeNull();
  });

  it("retains bookmarked profiles when a recent search is removed", async () => {
    setup().mockResolvedValueOnce(profile("nba"));
    search("nba");
    fireEvent.click(await screen.findByLabelText("Bookmark profile"));
    fireEvent.click(screen.getByLabelText("Back to search"));
    fireEvent.click(screen.getByText("Recent searches"));
    fireEvent.click(screen.getByLabelText("Remove @nba"));
    expect(screen.getByText("Profiles you search for will appear here.")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Bookmarks"));
    expect(screen.getByText("@nba")).toBeVisible();
    fireEvent.click(screen.getByLabelText("Unbookmark @nba"));
    expect(screen.queryByText("Bookmarks")).toBeNull();
  });

  it("never treats a failed response as downloaded media", async () => {
    setup().mockResolvedValueOnce(profile("nba")).mockResolvedValueOnce(new Response("error", { status: 403 }));
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click");
    search("nba");
    fireEvent.click(await screen.findByLabelText("Open image 2"));
    fireEvent.click(screen.getByLabelText("Download to device"));
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(click).not.toHaveBeenCalled();
  });
});
