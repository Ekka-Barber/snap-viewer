<div align="center">

# SnapViewer

**A fast, private, phone-first web app for viewing public Snapchat stories.**

[![Live demo](https://img.shields.io/website?url=https%3A%2F%2Fsnap-viewer.alazizi-255.workers.dev&label=live%20demo&style=flat-square)](https://snap-viewer.alazizi-255.workers.dev)
[![Checks](https://github.com/Ekka-Barber/snap-viewer/actions/workflows/checks.yml/badge.svg?branch=main)](https://github.com/Ekka-Barber/snap-viewer/actions/workflows/checks.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](LICENSE)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare%20Workers-F38020?logo=cloudflareworkers&logoColor=white&style=flat-square)](https://workers.cloudflare.com/)

[![React 18](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black&style=flat-square)](https://react.dev/)
[![Vite 8](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white&style=flat-square)](https://vite.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white&style=flat-square)](https://www.typescriptlang.org/)
[![Supabase Edge Functions](https://img.shields.io/badge/Supabase-Edge%20Functions-3FCF8E?logo=supabase&logoColor=white&style=flat-square)](https://supabase.com/docs/guides/functions)

</div>

![SnapViewer showing the public story grid for the NBA account](docs/screenshots/home-desktop.webp)

Search a Snapchat username, `@handle`, or profile link and watch the account's active public stories in a clean, full-screen player. Save the snaps you want to keep straight to your device.

- **Story player** with progress markers, native video controls, fullscreen mode, and manual navigation by tap, swipe, or keyboard.
- **Save snap** downloads the current image or video as a single file.
- **Bookmarks and recent searches** stay in your browser.
- **Installable PWA.** Add it to a home screen; the app shell reopens offline.
- **Private by design.** No accounts, analytics, tracking, or cloud storage.
- **Phone first.** Built for one hand and a 390 px screen, comfortable on desktop.

## Screenshots

| Desktop | Phone |
| :---: | :---: |
| <img src="docs/screenshots/viewer-desktop.webp" alt="Story player showing the first snap of a profile" width="420"> | <img src="docs/screenshots/viewer-mobile.webp" alt="Story player on a phone" width="250"> |

| Search | Story grid |
| :---: | :---: |
| <img src="docs/screenshots/search-mobile.webp" alt="Search screen" width="300"> | <img src="docs/screenshots/home-mobile.webp" alt="Story grid on a phone" width="300"> |

## How it works

```mermaid
flowchart LR
    B[Browser<br/>React PWA] -- "GET cors-proxy?username=" --> E[Supabase Edge Function<br/>cors-proxy]
    E -- "fetch public profile page" --> S[snapchat.com/@username]
    S -- "HTML with Flight chunks" --> E
    E -- "validated JSON: name, avatar, stories" --> B
    B -- "images and video, direct" --> C[(Snapchat CDN<br/>*.sc-cdn.net)]
```

The browser never scrapes Snapchat itself. A small Edge Function fetches the public profile page, decodes the embedded data without running page code, and returns only validated profile metadata. The browser validates that response again with Zod and loads the media directly from Snapchat's CDN.

| Guard | Where | Rule |
| :--- | :--- | :--- |
| Key | Edge Function | Request must carry one of the project's publishable keys. |
| Origin | Edge Function | Browser origin must be on the allow-list or a preview deployment host. |
| Input | Both | Username must match `^[a-z0-9][a-z0-9._-]{0,29}$`. |
| Output | Both | Media URLs must be `https://*.sc-cdn.net/` and at most 8 KB. Upstream HTML is never returned. |
| Upstream | Edge Function | 10 s timeout, 4 MB page cap, 30 requests per minute per isolate, 5-minute cache. |

Page formats and media availability can change at any time, and private profiles are not supported.

## Quick start

Requires Node.js 22.18 or newer.

```sh
git clone https://github.com/Ekka-Barber/snap-viewer.git
cd snap-viewer
npm ci
cp .env.example .env
npm run dev
```

Open <http://127.0.0.1:8080>. Set the two variables in `.env` first:

| Variable | Value |
| :--- | :--- |
| `VITE_SUPABASE_URL` | Supabase project URL, for example `https://example.supabase.co`. |
| `VITE_SUPABASE_ANON_KEY` | The project's publishable key. It is safe to ship. Never put a secret or service key in a `VITE_` variable. |

For the production build run `npm run build` and `npm run preview` on port 4173.

### Edge Function

Deploy `supabase/functions/cors-proxy` with the Supabase CLI or platform. Set one runtime variable, `SUPABASE_PUBLISHABLE_KEYS`, to a JSON object whose values are the keys the function should accept, for example `{"web":"sb_publishable_..."}`. Browser origins are allow-listed in `supabase/functions/cors-proxy/index.ts`. Add the origin you deploy to before release.

## Scripts

| Command | Runs |
| :--- | :--- |
| `npm run dev` | Vite dev server on `127.0.0.1:8080`. |
| `npm run build` | Production build to `dist/`. |
| `npm run preview` | Serves the production build on `127.0.0.1:4173`. |
| `npm run check` | Typecheck, ESLint, Vitest, production build, and Knip. |
| `npm run test:proxy` | Edge Function tests. Needs Deno 2. |

`deno check supabase/functions/*/index.ts` type-checks the functions. `npm audit` checks dependencies. CI runs all of these on every push and pull request.

## Deployment

The app is static and deploys to any HTTPS host. It runs on [Cloudflare Workers](https://workers.cloudflare.com/) with static assets:

| Setting | Value |
| :--- | :--- |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |
| Environment variables | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` |

`wrangler.jsonc` serves `dist/` and answers unknown paths with `index.html`, so client-side routes work. Vite injects the build's asset list into the service worker, which caches only the app shell. To deploy from a terminal, run `npm run build` and then `npx wrangler deploy`.

## Keyboard shortcuts

| Key | Action |
| :--- | :--- |
| `←` / `→` | Previous or next snap |
| `Space` | Play or pause a video |
| `M` | Mute or unmute |
| `F` | Fullscreen |
| `Esc` | Exit fullscreen, then close the player |

Swipe left or right to move between snaps and swipe down to close.

## Privacy

Only the username you search is sent to the Edge Function. Snapchat serves the media directly to your browser and can see your device's IP address. Recent searches and bookmarks live in your browser's local storage, and each has a remove button. Downloads stay on your device. The app sends no activity events and writes nothing to a database.

## Disclaimer

SnapViewer is not affiliated with, endorsed by, or sponsored by Snap Inc. Snapchat restricts automated collection in its [terms](https://www.snap.com/terms). Use this software only where you have the necessary permission, view only public content, and save only media you have the right to keep.

## License

[MIT](LICENSE)
