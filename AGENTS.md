# AGENTS.md — SnapViewer

## What This Is

SnapViewer is a PWA for browsing active public Snapchat stories and saving individual snaps to the device. Search history and bookmarks stay in this browser. No cloud uploads, visitor analytics, tracking or push notifications are part of the current app.

## Commands

```bash
npm run dev          # Vite on 127.0.0.1:8080
npm run check        # App and tooling types, lint, tests, production build, Knip
npm run test:proxy   # Isolated Edge Function tests with Deno 2
npm run preview      # Production build on 127.0.0.1:4173
```

## Architecture

Vite 8, React 18, TypeScript, React Router 7, Tailwind 3 and Radix. The app enters through src/main.tsx and src/App.tsx. The root route in src/pages/Index.tsx coordinates search, local profiles and playback. The wildcard route is a noindex 404.

- SearchInput validates submissions with normalizeUsername from src/utils/storyApi.ts. useSnapchatStories keys SWR requests by normalized username and cancels superseded loads.
- supabase/functions/cors-proxy/index.ts checks the project publishable key, origin, method, username and upstream limits. profile.ts decodes Flight chunks as data and distinguishes public stories from highlights. The client validates the response with Zod 4. Story is defined in src/utils/storyApi.ts.
- ThumbnailGrid and StoryViewer use direct CDN URLs. StoryViewer uses a Radix dialog, native video controls, useFullscreen, useTouchGestures and useStoryDownload. Save performs one device download.
- Vite injects the build asset list into public/sw.js. The service worker caches only the app shell.
- The legacy tables and bucket are closed to browser roles. The push endpoint is retired. No database reads or writes are needed by the browser.

## Environment Variables

Client builds require VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (publishable key). The Edge Function reads SUPABASE_PUBLISHABLE_KEYS from the runtime. Keep environment files out of git. See .env.example for placeholders.

## Coding Rules

### TypeScript

- Strict mode is **on** (`strict: true` in tsconfig.app.json)
- Path alias: `@/` → `./src/`
- Prefer `unknown` over `any`; narrow types before use
- Parse external data as `unknown` then validate with Zod
- Async in React: use `() => { void fn(); }` — never pass async directly to props

### React

- All component props must be typed (interface or type)
- No side effects during render — use `useEffect`
- Use `useCallback` for functions passed as props
- Use `useRef` for mutable values that don't trigger re-renders
- No comments unless logic is complex

### Files

- Max 350 lines per file — split if larger
- One responsibility per file
- PascalCase for components, camelCase for utilities
- Named exports for utilities/hooks, default export for page components

### State

- UI state: React `useState`
- Server state: SWR
- Persistent client state: `useLocalStorage` hook
- Server-side state: Supabase REST API (no Supabase client library)

### Error Handling

- Expose user-facing errors in an accessible status or alert
- Keep profile retries explicit. Never retry invalid or private profiles automatically
- Always handle loading states
- Use `logger.error()` in catch blocks

## Quality Gates

```bash
npm run check
npm audit
deno check supabase/functions/*/index.ts
npm run test:proxy
```

Keep frontend tests in src and Edge Function fixtures beside the handler. Keep the shadcn primitives in src/components/ui consistent.
