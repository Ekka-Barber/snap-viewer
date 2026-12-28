import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";

export default defineConfig({
  server: { host: "127.0.0.1", port: 8080, strictPort: true },
  preview: { host: "127.0.0.1", port: 4173, strictPort: true },
  plugins: [
    react(),
    {
      name: "dev-react-refresh",
      apply: "serve",
      transformIndexHtml: html => html.replace("script-src 'self';", "script-src 'self' 'unsafe-inline';"),
    },
    {
      name: "precache-viewer",
      apply: "build",
      writeBundle({ dir }, bundle) {
        if (!dir) return;
        const assets = [
          "/", "/manifest.webmanifest", "/icon.svg", "/icon-192.png", "/icon-512.png",
          ...Object.keys(bundle).filter(file => /\.(js|css|woff2)$/.test(file)).map(file => "/" + file),
        ];
        const file = path.join(dir, "sw.js");
        const source = readFileSync(file, "utf8").replace("/* precache */ []", JSON.stringify(assets));
        const hash = createHash("sha256").update(source);
        for (const asset of assets) hash.update(readFileSync(path.join(dir, asset === "/" ? "/index.html" : asset)));
        writeFileSync(file, source.replace("BUILD_ID", hash.digest("hex").slice(0, 16)));
      },
    },
  ],
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "./src") },
    dedupe: ["react", "react-dom", "react/jsx-runtime", "react/jsx-dev-runtime"],
  },
});
