import { useEffect } from "react";

export default function NotFound() {
  useEffect(() => {
    document.title = "Page not found | SnapViewer";
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex";
    document.head.append(meta);
    return () => {
      document.title = "SnapViewer";
      meta.remove();
    };
  }, []);

  return <main><h1>Page not found</h1><a href="/">Search public stories</a></main>;
}
