# Deployment (AWS Amplify Hosting)

| Branch | Amplify environment | URL | Jira status |
| --- | --- | --- | --- |
| `develop` | QA / staging | `https://develop.<app-id>.amplifyapp.com` | QA |
| `main` | Production | `https://main.<app-id>.amplifyapp.com` (or a custom domain) | UAT |
| PR branches | PR previews | `https://pr-<n>.<app-id>.amplifyapp.com` | Develop |

## When

Connect Amplify once there is something to build, i.e. when the scaffold (KAN-59) is merged into `develop`. Connecting before that only produces failed builds.

1. Scaffold merged into `develop`: connect the app with the `develop` branch. This is the QA site.
2. First `release/*` merged into `main`: add the `main` branch. This is production.

## How

1. Amplify console > **Create new app** > **GitHub** > authorise the Amplify GitHub App for `gmcaquino/chess-day` only.
2. Pick branch `develop`. Amplify detects Vite; confirm build settings (or commit an `amplify.yml`):
   - build: `npm ci` then `npm run build`
   - artifacts: `dist` (Vite) or `build` (SvelteKit static adapter)
3. Leave **auto-build** on: every merge into `develop` redeploys QA.
4. Later: **Add branch** > `main`, auto-build on. Optionally attach a custom domain to `main` only.
5. **Previews** > enable for `develop` (PRs into `develop` get their own URL and are torn down when closed).
6. Optional: **Access control** > password-protect `develop` so only testers see QA.
7. **Rewrites and redirects**: add the SPA fallback `</^[^.]+$|\.(?!(css|gif|ico|jpg|js|png|txt|svg|woff|woff2|ttf|map|json|wasm|webmanifest)$)([^.]+$)/>` > `/index.html` (200) if the app uses client-side routes.

## Headers for multi-threaded Stockfish

`customHttp.yml` in the repo root sets `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` on every path, for every branch. Amplify reads it on each build; do not also set headers in the console, or they conflict.

Check after the first deploy: in the browser console, `crossOriginIsolated` must be `true`. Every asset (engine `.wasm`, fonts, piece images) must be served from the same origin, or it will be blocked under COEP. The service worker for the PWA must not strip these headers from cached responses.

## Service worker (installable app)

`public/sw.js` caches the page, built assets, engine, icons and any puzzle data already loaded, so the installed app opens offline. Cached responses keep the COOP/COEP headers they were fetched with. `customHttp.yml` serves `sw.js` with `Cache-Control: no-cache` so updates reach installed copies. The engine and icons are cached by fixed name: when replacing them, bump `VERSION` in `sw.js` so old caches are dropped.

## Public repo and previews

Because the repo is public, anyone can open a PR from a fork, and Amplify may build it. Keep no secrets in Amplify environment variables (the app has none), and turn previews off if build minutes start to climb.

## Account and sync (Supabase)

The personal account (KAN-63) uses a free Supabase project, `chess-day` (ref `xvsqfcesuwixnltkybmu`, us-east-1). The app calls its Auth and REST APIs with `fetch` (`src/lib/account.js`); the URL and publishable key are public by design.

- Table `public.saves`: one row per account (`user_id`, `data` jsonb, `updated_at`), row level security so each account reads and writes only its own row.
- Sign-ups are limited to the owner: a `before insert` trigger on `auth.users` rejects any email not in `public.private_owner` (no access for anon or signed-in users). To allow another person, insert their email there.
- Sync: newer `savedAt` wins on sign-in, app start and when the app comes back to the foreground; changes upload 2 seconds after they happen. A device with nothing played takes the account's save.
- Free projects pause after a week with no requests; resume from the Supabase dashboard if sign-in stops working after a long break.

## Cost

- Free tier (new AWS accounts, first 12 months, or as covered by account credits): about 1,000 build minutes, 5 GB storage and 15 GB data served per month.
- After that, pay as you go: about $0.01 per build minute, $0.023 per GB stored per month, $0.15 per GB served.
- For a small static site used by a few people, expect cents per month. Each push to `develop`, `main` or a PR preview is one build (typically 1 to 3 minutes).
- Set an AWS Budget alert (for example $1/month) so any charge is visible early.
