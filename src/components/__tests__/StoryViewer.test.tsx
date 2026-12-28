import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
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
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("public story viewer", () => {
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
    fireEvent.click(screen.getByText("Save snap"));
    await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
    expect(network).toHaveBeenCalledTimes(2);
    expect(await screen.findByText("Save started")).toBeVisible();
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
    const touches = [{ clientX: 80, clientY: 50 }];
    fireEvent.touchStart(image, { touches, changedTouches: touches });
    fireEvent.touchEnd(image, { changedTouches: [{ clientX: 80, clientY: 210 }] });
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
    fireEvent.click(screen.getByText("Save snap"));
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(click).not.toHaveBeenCalled();
  });
});
