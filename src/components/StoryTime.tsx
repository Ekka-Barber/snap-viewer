import { useEffect, useState } from "react";
import type { Story } from "@/utils/storyApi";

function duration(ms: number, remaining = false) {
  if (ms < 60000) return "<1m";
  const minutes = remaining ? Math.ceil(ms / 60000) : Math.floor(ms / 60000);
  if (minutes < 60) return minutes + "m";
  const hours = Math.floor(minutes / 60);
  if (hours >= 24) return Math.floor(hours / 24) + "d";
  return hours + "h" + (remaining && minutes % 60 ? " " + minutes % 60 + "m" : "");
}

export default function StoryTime({ story }: { story: Story }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  const { postedAtMs, expiresAtMs } = story;
  return <>
    {postedAtMs && postedAtMs <= now && <> · <time dateTime={new Date(postedAtMs).toISOString()}
      title={new Date(postedAtMs).toLocaleString()}>{duration(now - postedAtMs)} ago</time></>}
    {expiresAtMs && <> · <time dateTime={new Date(expiresAtMs).toISOString()}
      title={new Date(expiresAtMs).toLocaleString()}>{expiresAtMs > now ? duration(expiresAtMs - now, true) + " left" : "Expired"}</time></>}
  </>;
}
