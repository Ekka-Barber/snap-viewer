import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { SWRConfig } from "swr";
import Index from "@/pages/Index";
import { verifyEmail } from "@/utils/snapLibrary";

const auth = vi.hoisted(() => {
  const session = { user: { id: "owner" }, access_token: "test-token" };
  let listener: (event: string, value: typeof session | null) => void;
  return {
    onAuthStateChange: (callback: typeof listener) => {
      listener = callback;
      return { data: { subscription: { unsubscribe: vi.fn() } } };
    },
    getSession: async () => ({ data: { session } }),
    signInWithOtp: vi.fn(async () => ({})),
    verifyOtp: vi.fn(async () => { listener?.("SIGNED_IN", session); return {}; }),
    signOut: vi.fn(async () => { listener("SIGNED_OUT", null); return {}; }),
  };
});
vi.mock("@supabase/auth-js", () => ({ AuthClient: class { constructor() { return auth; } } }));

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

async function signIn(authorized: boolean) {
  const network = vi.fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json(authorized ? [{ email: "person@example.org" }] : []))
    .mockResolvedValueOnce(Response.json([]));
  vi.stubGlobal("fetch", network);
  render(<SWRConfig value={{ provider: () => new Map() }}><Index /></SWRConfig>);
  fireEvent.click(screen.getByText("Saved snaps"));
  fireEvent.change(await screen.findByLabelText("Sign in with your library email"), { target: {value: "person@example.org"} });
  fireEvent.click(screen.getByText("Send sign-in email"));
  fireEvent.change(await screen.findByLabelText("Email code or sign-in link"), { target: { value: "123456" } });
  fireEvent.click(screen.getByText("Sign in"));
  await screen.findByText("Sign out");
  expect(auth.verifyOtp).toHaveBeenCalledWith({ email: "person@example.org", token: "123456", type: "email" });
  return network;
}

it("scopes uploads to the signed-in user and keeps the device action separate", async () => {
  const network = await signIn(true);
  await screen.findByText(/Tap the download icon/);
  const file = () => new Response("image", {headers: {"Content-Type":"image/jpeg"}});
  network.mockResolvedValueOnce(Response.json({
    username:"nba", displayName:"NBA", stories:[{id:"snap01",mediaType:"image",mediaUrl:"https://cf-st.sc-cdn.net/one"}],
  })).mockResolvedValueOnce(file()).mockResolvedValueOnce(Response.json({}))
    .mockResolvedValueOnce(Response.json([{name:"nba.snap01.jpg",created_at:"2026-01-01T10:00:00Z"}]))
    .mockResolvedValueOnce(file());
  fireEvent.change(screen.getByRole("textbox"), { target: {value: "nba"} });
  fireEvent.click(screen.getByText("Search"));
  fireEvent.click(await screen.findByLabelText("Open image 1"));
  fireEvent.click(screen.getByLabelText("Save to private library"));
  expect(await screen.findByText("Saved to library")).toBeInTheDocument();
  const [path, init] = network.mock.calls[4];
  expect(path).toContain("/storage/v1/object/snap-library/owner/nba.snap01.jpg");
  expect(init?.method).toBe("POST");
  expect(init?.headers).toMatchObject({Authorization:"Bearer test-token", "x-upsert":"false"});
  expect(init?.body).toBeInstanceOf(Blob);
  URL.createObjectURL = vi.fn(() => "blob:saved");
  URL.revokeObjectURL = vi.fn();
  fireEvent.click(screen.getByLabelText("Close story"));
  fireEvent.click(await screen.findByRole("button", {name: /Photo @nba/}));
  expect(await screen.findByAltText("Saved snap")).toHaveAttribute("src", "blob:saved");
  expect(screen.getByText("Download to device")).toHaveAttribute("download", "nba.snap01.jpg");
  expect(network.mock.calls.at(-1)?.[0]).toContain("/authenticated/snap-library/owner/nba.snap01.jpg");
  fireEvent.click(screen.getByText("Sign out"));
  await screen.findByText("Send sign-in email");
  expect(screen.queryByAltText("Saved snap")).toBeNull();
  expect(URL.revokeObjectURL).toHaveBeenCalled();
});

it("denies other accounts before fetching any private files", async () => {
  const network = await signIn(false);
  expect(await screen.findByText(/does not have library access/)).toBeVisible();
  expect(network).toHaveBeenCalledTimes(1);
});

it("rejects links from a different project", async () => {
  await expect(verifyEmail("a@example.org", "https://wrong.invalid/auth/v1/verify?type=signup&token=abc")).rejects.toThrow();
  expect(auth.verifyOtp).not.toHaveBeenCalled();
});

it("verifies the token from a project email without following the redirect", async () => {
  const link = new URL("/auth/v1/verify", import.meta.env.VITE_SUPABASE_URL);
  link.search = "?type=signup&token=test-only&redirect_to=https://example.invalid";
  await verifyEmail("a@example.org", link.toString());
  expect(auth.verifyOtp).toHaveBeenCalledWith({ token_hash: "test-only", type: "email" });
});
