<div align="center">

# SnapViewer

**A fast, private, phone-first web app for viewing public Snapchat stories.**

[![Checks](https://github.com/Ekka-Barber/snap-viewer/actions/workflows/checks.yml/badge.svg?branch=main)](https://github.com/Ekka-Barber/snap-viewer/actions/workflows/checks.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](LICENSE)
[![Cloudflare Pages](https://img.shields.io/badge/Cloudflare%20Pages-F38020?logo=cloudflarepages&logoColor=white&style=flat-square)](https://pages.cloudflare.com/)

[![React 18](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black&style=flat-square)](https://react.dev/)
[![Vite 8](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white&style=flat-square)](https://vite.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white&style=flat-square)](https://www.typescriptlang.org/)
[![Supabase Edge Functions](https://img.shields.io/badge/Supabase-Edge%20Functions-3FCF8E?logo=supabase&logoColor=white&style=flat-square)](https://supabase.com/docs/guides/functions)

</div>

![SnapViewer showing the public story grid for the NBA account](docs/screenshots/home-desktop.webp)

Search a Snapchat username, `@handle`, or profile link and watch the account's active public stories in a clean, full-screen player. Download individual snaps to your device or sign in by email to save to a private Supabase library.

- **Story player** with full-screen playback, an optional fit view and tap, swipe and keyboard controls. Photos wait for a tap. Videos advance when they end.
- **One download icon** saves to the device when signed out and to the private library when signed in. Open a saved snap for a device copy.
- **Bookmarks** check for unwatched snaps when expanded. Watched IDs, recent searches and bookmarks stay in your browser.
- **Profile details** include the photo, bio and latest profile update when a public profile has no active snaps. Dates and expiry times appear only when provided.
- **Installable PWA.** Add it to a home screen; the app shell reopens offline.
- **Private by design.** No analytics or tracking. Public viewing requires no account.
- **Phone first.** Built for one hand and a 390 px screen, comfortable on desktop.

## Screenshots from the earlier player layout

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

### Private library

1. Apply the `private_snap_library` and `email_library_access` migrations in order. They create a new private `snap-library` bucket. Existing legacy files are separate.
2. Enable email sign-in with email confirmation in Supabase Auth. Keep signups enabled for first-time access or create the account in advance. Use [Supabase email templates](https://supabase.com/docs/guides/auth/auth-email-passwordless) with `{{ .Token }}` in both signup and magic-link emails for numeric codes. The default service can email team addresses. Configure [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) for other addresses.
3. Authorize the owner in the project's SQL editor. Keep real addresses outside this repository.

```sql
insert into public.snap_library_owners(email) values (lower('owner@example.com'));
```

Open **Saved snaps** and request a sign-in email. Enter the code or copy the unopened sign-in link into the same form. Only an authorized email session can list or upload files in its own account folder. Each file can be up to 50 MiB. Saving the same snap again leaves the existing copy in place.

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

The app is static and deploys to any HTTPS host. It runs on [Cloudflare Pages](https://pages.cloudflare.com/):

| Setting | Value |
| :--- | :--- |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Environment variables | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` |

`public/_redirects` provides the index fallback for client-side routes, and Vite injects the build's asset list into the service worker so only the app shell is cached. The project is connected to this repository: every push to `main` builds and deploys production, and pull requests get preview deployments, which the Edge Function allow-list accepts. To deploy from a terminal, run `npm run build` and then `npx wrangler pages deploy dist`.

## Keyboard shortcuts

| Key | Action |
| :--- | :--- |
| `←` / `→` | Previous or next snap |
| `Space` | Play or pause a video |
| `M` | Mute or unmute |
| `F` | Fullscreen |
| `Esc` | Exit fullscreen, then close the player |

Tap the right half for the next snap and the left half for the previous one. Hold a video to pause, release to resume, or swipe down to close. Horizontal swipes also navigate.

## Privacy

A search sends the selected username to the Edge Function. Expanding Bookmarks also checks those profiles. Snapchat serves media directly to your browser and can see your device's IP address. You can remove local searches and bookmarks individually and clear watched history under Recent searches. Signing in stores a session in the browser. Cloud saves send the selected media and filename to Supabase Storage. The app does not upload viewing history.

## Disclaimer

SnapViewer is not affiliated with, endorsed by, or sponsored by Snap Inc. Snapchat restricts automated collection in its [terms](https://www.snap.com/terms). Use this software only where you have the necessary permission, view only public content, and save only media you have the right to keep.

## License

[MIT](LICENSE)
