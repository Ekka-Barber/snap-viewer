import { useEffect, useState, type FormEvent } from "react";
import { ChevronDown, Cloud, Download, Film, Image } from "lucide-react";
import useSWR from "swr";
import { libraryAuth, listSnaps, pageSize, readSnap, verifyEmail } from "@/utils/snapLibrary";
import type { useLibrary } from "@/hooks/useLibrary";
import { logger } from "@/utils/logger";
import "./SavedSnaps.css";

function EmailLogin() {
  const [sent, setSent] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const value = String(new FormData(event.currentTarget).get("login")).trim();
    setBusy(true);
    setError("");
    try {
      if (!sent) {
        const auth = await libraryAuth();
        const { error } = await auth.signInWithOtp({
          email: value, options: { emailRedirectTo: window.location.origin + "/" },
        });
        if (error) throw error;
        setSent(value);
      } else {
        const { error } = await verifyEmail(sent, value);
        if (error) throw error;
      }
    } catch {
      logger.error("Library sign-in failed");
      setError(sent ? "Invalid or expired code or link. Request a new email and try again."
        : "Could not send the email. Check the address and try again later.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="email-login" onSubmit={event => { void submit(event); }}>
      <label htmlFor="login">{sent ? "Email code or sign-in link" : "Sign in with your library email"}</label>
      {sent && <p role="status">Check {sent}. Enter the code or copy the link from the email without opening it.</p>}
      <input key={sent} name="login" id="login" required type={sent ? "password" : "email"}
        placeholder={sent ? "Paste code or link" : "Email address"} autoComplete={sent ? "one-time-code" : "email"} />
      <button className="primary" disabled={busy}>{busy ? "Please wait…" : sent ? "Sign in" : "Send sign-in email"}</button>
      {sent && <button type="button" disabled={busy} onClick={() => { setSent(""); setError(""); }}>Start over</button>}
      {error && <p role="alert">{error}</p>}
    </form>
  );
}

function SavedMedia({ owner, name }: { owner: string; name: string }) {
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    let src: string;
    void readSnap(owner, name, controller.signal).then(file => {
      if (controller.signal.aborted) return;
      src = URL.createObjectURL(file);
      setUrl(src);
    }).catch(() => {
      if (controller.signal.aborted) return;
      logger.error("Could not load saved snap");
      setFailed(true);
    });
    return () => {
      controller.abort();
      if (src) URL.revokeObjectURL(src);
    };
  }, [name, owner]);

  if (failed) return <p role="alert">Could not open that snap. Close and try again.</p>;
  if (!url) return <p role="status">Loading snap…</p>;
  return <div className="saved-media">
    {name.endsWith(".mp4") ? <video playsInline controls src={url} aria-label="Saved video" /> : <img alt="Saved snap" src={url} />}
    <a href={url} download={name}><Download size={18} />Download to device</a>
  </div>;
}

function LibraryFiles({ owner }: { owner: string }) {
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState("");
  const { data, error, isLoading, mutate } = useSWR(["saved-snaps", owner, offset],
    ([, id, start]) => listSnaps(id, start), { shouldRetryOnError: false });
  if (isLoading) return <p role="status">Loading library…</p>;
  if (error || !data) return <p role="alert">Could not load saved snaps. <button onClick={() => { void mutate(); }}>Retry</button></p>;
  return <>
    {!data.length && <p>Tap the download icon in the player to save snaps here.</p>}
    {data.slice(0, pageSize).map(({ name, created_at }) => {
      const open = name === selected;
      const Icon = name.endsWith(".mp4") ? Film : Image;
      const date = new Date(created_at);
      const username = name.split(".").slice(0, -2).join(".");
      const kind = name.endsWith(".mp4") ? "Video" : "Photo";
      return <div className="saved-file" key={name}>
        <button aria-label={kind + " @" + username + ", " + date.toLocaleString()} aria-expanded={open} onClick={() => setSelected(open ? "" : name)}>
          <Icon size={18} aria-hidden />
          <span>@{username}</span>
          <time dateTime={created_at}>{date.toLocaleString(undefined, { dateStyle: "short", timeStyle: "short" })}</time>
        </button>
        {open && <SavedMedia name={name} owner={owner} />}
      </div>;
    })}
    {offset > 0 && <button onClick={() => setOffset(offset - pageSize)}>Newer</button>}
    {data.length > pageSize && <button onClick={() => setOffset(offset + pageSize)}>Older</button>}
  </>;
}

export default function SavedSnaps({ library }: { library: ReturnType<typeof useLibrary> }) {
  const [open, setOpen] = useState(false);
  const { user, owner, isLoading, problem, signOut } = library;
  return (
    <details onToggle={event => {
      setOpen(event.currentTarget.open);
      if (event.currentTarget.open) library.setActive(true);
    }}>
      <summary><Cloud />Saved snaps<ChevronDown /></summary>
      {open && <div className="saved-library">
        {!user && <EmailLogin />}
        {isLoading && <p role="status">Checking access…</p>}
        {problem && <p role="alert">{problem}</p>}
        {owner && <LibraryFiles owner={owner} key={owner} />}
        {user && <button onClick={() => { void signOut(); }}>Sign out</button>}
      </div>}
    </details>
  );
}
