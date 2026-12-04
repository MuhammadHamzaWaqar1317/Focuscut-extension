# FocusCut

A Chrome extension that blocks the distracting **parts** of websites, like YouTube Shorts, home feeds and recommendations, instead of whole sites. It is built for students and developers who need YouTube for a lecture but not the 40 Shorts next to it.

- **Site blocklist.** Block whole sites from the popup ("Block this site") or the options page. Blocked sites show a calm page instead. The free plan allows 5 sites.
- **Partial-site presets.** On YouTube you can hide Shorts shelves, the Shorts sidebar entry, the home feed, recommendations, end-screen suggestions and comments, and you can make `/shorts/…` links open as normal videos or block them. On Instagram you can hide Reels, the feed and Explore while DMs keep working.
- **Focus sessions.** Start a 25, 50 or custom-length session. While it runs, nothing can be unblocked or removed.
- **Friction unlock.** Outside a session, unblocking means waiting 30 seconds or typing a random sentence, then giving a short reason. The unlock lasts 5, 10 or 15 minutes and then the site is blocked again automatically.
- **Private by design.** Manifest V3, no remote code, no analytics. See [PRIVACY.md](PRIVACY.md).

## Setup

Requirements: Node 20+ (CI uses Node 24) and Chrome 116+.

```bash
npm install            # also runs `wxt prepare` to generate types
cp .env.example .env   # optional, see "Configuration"
```

## Develop

```bash
npm run dev            # WXT dev server: opens Chrome with the extension and hot reload
```

To load it in your own Chrome profile instead, run `npm run build`, open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and pick `.output/chrome-mv3`.

The **dev-only "mock licence is Pro" switch** appears at the bottom of the options page (Account section) only in `npm run dev` builds.

## Test

```bash
npm run lint           # ESLint + Prettier check
npm run typecheck      # tsc --noEmit (strict)
npm test               # Vitest unit tests (in-memory chrome.* mock)
npm run test:e2e       # builds, then Playwright with the unpacked extension loaded
HEADED=1 npx playwright test   # watch the browser
SCREENS=1 npx playwright test screens   # refresh UI screenshots into test-results/screens
```

The end-to-end tests load the real built extension into Playwright's Chromium. Requests to `youtube.com` and `instagram.com` are answered with small local HTML fixtures (`tests/e2e/pages`) that copy the real DOM structure. The tests run offline and deterministically while the real content scripts and DNR rules still apply, because the URLs match.

## Build

```bash
npm run build          # -> .output/chrome-mv3 (load unpacked)
npm run zip            # -> .output/focuscut-<version>-chrome.zip for the Web Store
```

## Configuration

Build-time environment variables, read from `.env` or the CI environment. Only `WXT_`-prefixed variables reach the bundle.

| Variable | Used by | Default |
| --- | --- | --- |
| `WXT_PRESETS_URL` | Daily preset refresh in the service worker, plus the "Check for updates" button in options | empty, so only the bundled presets are used |
| `WXT_API_BASE_URL` | Reserved for a real licence service. The mock ignores it. | empty |

## How it works

```
popup / options / blocked.html ──(typed messages)──▶ service worker ──▶ chrome.storage.local / sync
        ▲                                                │
        └──── Redux store mirrors storage ◀── onChanged ─┤
                                                         ▼
                                            syncRules() ──▶ declarativeNetRequest dynamic rules
content scripts (YouTube, Instagram) ◀── storage (toggles, presets) ── inject CSS + follow SPA navigation
```

- **Every state change goes through the service worker** (`src/lib/handlers.ts`). It enforces the rules (session lock, site limit, friction checks) no matter which page asks. It only accepts messages from FocusCut's own pages.
- **`syncRules()`** (`src/lib/dnr.ts`) builds the full set of DNR rules from storage with a pure function (`src/lib/rules.ts`) and swaps them in one atomic call. It runs on install, startup, storage changes, permission changes and alarms. DNR rules persist while the service worker sleeps, so blocking never depends on the worker being awake.
- **Sessions and unlocks** are stored in `chrome.storage.local` with `chrome.alarms` for their end times. On startup and on every alarm the worker reconciles state from storage alone.
- **Content scripts** run at `document_start`. Each injects one `<style>` element for the enabled toggles and re-applies it on SPA navigation (`yt-navigate-finish`, the Navigation API, `popstate`, plus a `MutationObserver` fallback). Toggle changes apply live.

### Layout

```
src/
  entrypoints/       background.ts, popup/, options/, blocked/, youtube.content.ts, instagram.content.ts
  presets/           youtube.json, instagram.json, schema.ts (zod), index.ts (merge), loader.ts (remote)
  lib/               storage, schemas, rules, dnr, blocklist, session, unlock, friction, hider,
                     features.ts (canUse), licence/ (LicenceService, MockLicenceService)
  store/             Redux Toolkit slice mirroring storage
  components/        shadcn/ui primitives + app components
tests/unit           Vitest
tests/e2e            Playwright specs + fixture pages
```

## Updating preset selectors

YouTube and Instagram change their markup often. When something stops being hidden:

1. Open the site, inspect the element and find a stable selector. Prefer custom element names (`ytd-reel-shelf-renderer`), attributes (`[is-shorts]`) and `href` patterns (`a[href^="/shorts/"]`) over generated class names.
2. Edit `src/presets/<site>.json`:
   - `hideSelectors[]` maps a `toggle` to CSS `selectors`. Add `pathPattern` (a regex on `location.pathname`) to limit a rule to some pages. Instagram's feed rule uses `"^/$"`, which keeps DMs visible.
   - `urlRules[]` maps a `toggle` to a regex and an action (`redirect` with a DNR `substitution` such as `https://www.youtube.com/watch?v=\\2`, or `block`). **The regex must match the whole URL** (end it with `.*$`), because DNR replaces only the matched part.
   - Each selector becomes its own CSS rule, so one invalid selector can't break the others.
3. Bump `version`.
4. Update the fixture in `tests/e2e/pages/` to match the new markup and run `npm test && npm run test:e2e`. The unit tests check the schema, that every toggle is used, and that content-script `matches` equal the JSON.

### Shipping selector fixes without a store release

Host a JSON file at `WXT_PRESETS_URL` with this shape:

```json
{ "presets": [ { "id": "youtube", "version": 2, "...": "same shape as src/presets/youtube.json" } ] }
```

The service worker fetches it once a day, validates every preset with zod and uses a remote preset only if its `version` is **higher** than the bundled one. `matches` and `domains` always stay pinned to the bundled values, so remote data can change selectors and URL rules but can never widen where FocusCut runs. Anything invalid or unreachable falls back to the bundled copy. The file is data only and is never executed, which keeps it within MV3's no-remote-code policy.

The extension fetches without host permission for that origin, so the server must send `Access-Control-Allow-Origin: *` (or the extension's origin). Static hosts such as GitHub Pages or a CDN do this by default.

## Pro readiness and swapping the licence service

There are no accounts or payments yet. The seams are:

- `src/lib/schemas.ts`: the `Licence` type `{ sub, product: "focuscut", plan: "free" | "pro", features[], exp, install_id }` (`exp` is in unix seconds, `0` = never) and the `FEATURES` list (`unlimited_sites`, `unlock_insights`).
- `src/lib/features.ts`: `canUse(feature)` reads the stored licence and is the only gate. It requires `plan === "pro"`, an unexpired `exp` and the feature in `features`.
- `src/lib/licence/LicenceService.ts`: the interface (`signIn`, `signOut`, `refresh`, `getLicence`, `openUpgrade`, `openBilling`).
- `src/lib/licence/MockLicenceService.ts`: a local-only implementation. "Upgrade" opens `options.html#pro`.
- `src/lib/licence/index.ts`: **the one line that picks the implementation.**
- A random `install_id` (`crypto.randomUUID()`) is created on first install (`src/lib/installId.ts`).

To plug in a real backend:

1. Write `HttpLicenceService implements LicenceService` using `API_BASE_URL` from `src/lib/env.ts`:
   - `signIn`: run `chrome.identity.launchWebAuthFlow` (add the `identity` permission) against your auth endpoint, then `refresh()`.
   - `refresh`: `GET ${API_BASE_URL}/licence?install_id=…` with the session token. **Verify the response's signature** (for example a JWT signed by your server, checked with a bundled public key) and then `setLocal('licence', licence)`.
   - `openUpgrade` / `openBilling`: `` chrome.tabs.create({ url: `${API_BASE_URL}/checkout` }) `` and the customer portal.
   - `getLicence`: keep reading from storage so `canUse()` works offline.
2. Change `src/lib/licence/index.ts` to `export const licenceService: LicenceService = new HttpLicenceService();`. `mockLicenceService` then becomes `null`, which hides the dev toggle and makes `setMockPlan` refuse.
3. Add the API origin to `host_permissions` in `wxt.config.ts`, or serve CORS headers for the extension origin.
4. Add a periodic alarm that calls `licenceService.refresh()` (for example daily) so expired subscriptions downgrade.
5. Update PRIVACY.md (the licence section) before shipping.

UI code never touches the service directly. It sends `{ type: 'licence', action }` messages, so nothing else needs to change.

## Design notes and decisions

These are choices I made where the brief left room:

- **Permissions.** I added `activeTab` to the brief's `storage`, `declarativeNetRequest` and `alarms`. Without it the popup can't read the current tab's URL for "Block this site". It doesn't trigger an install warning.
- **Custom sites and host access.** DNR can redirect to `blocked.html` only with host access to the site. When you block a site FocusCut requests `*://domain/*` and `*://*.domain/*` at runtime. If you decline, the site is still blocked, but with Chrome's own error page. Granting access later upgrades the rule automatically through `permissions.onAdded`. This also covers the popup closing while the permission prompt is open.
- **Blocked-page URL.** The original URL travels in the fragment (`blocked.html#https://…`), so `&` and `#` survive without encoding.
- **Sessions can't be stopped early.** There is no "end session" button on purpose. Starting a session also re-locks any active temporary unblocks. During a session you can still turn additional preset toggles **on**, but not off.
- **Friction is verified by the service worker.** The worker issues the sentence and the 30-second timer start, so editing the blocked page can't skip them. Challenges are single-use. Paste and drop are disabled in the sentence box.
- **Re-blocking.** When an unlock expires (or you press "Block now", or start a focus session), the DNR rule comes back and any tab already open on that site is moved to the blocked page right away. This uses `tabs.query` filtered by URL, which works for sites FocusCut already has host access to, so it needs no `tabs` permission and no extra install warning. Sites that are hard-blocked because access was declined can't be found this way; they are blocked on their next navigation.
- **Shorts: redirect vs block.** These are two toggles. If both are on, block wins, which matches DNR's own precedence. Preset blocks show FocusCut's page with a "Change what FocusCut hides" link instead of an Unblock button.
- **Instagram Reels.** The Reels tab and the `/reels/` feed are hidden or redirected to DMs. A single reel someone sends you in DMs (`/reel/ID`) still opens, because the brief says to keep DMs working.
- **Nothing is hidden by default.** "Block only what the user chose." All preset toggles start off.
- **Pro features.** These are "unlimited sites" and "unblock insights" (per-site counts and full history; the free plan shows the latest 5 reasons). Everything else in the brief is free.
- **shadcn/ui.** The components in `src/components/ui` are vendored by hand following shadcn's new-york style (`components.json` is present, so `npx shadcn add …` works for more).
- **Settings split.** `sync` holds preset toggles, friction mode, default unlock length and custom session length. `local` holds the blocklist, sessions, unlocks, reasons, licence, install id, preset cache and the pending friction challenge.
