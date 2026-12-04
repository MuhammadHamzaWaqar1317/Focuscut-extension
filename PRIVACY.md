# FocusCut privacy policy

_Last updated: 4 December 2026_

FocusCut does not collect your browsing data. Nothing you visit, block or unblock leaves your browser.

## What stays on your device

FocusCut stores the following with Chrome's extension storage. It is never sent anywhere.

| Data | Where | Why |
| --- | --- | --- |
| Sites you block | `chrome.storage.local` | Builds the blocking rules |
| Focus session start/end times | `chrome.storage.local` | Keeps blocks locked until the session ends |
| Temporary unblocks and the reasons you type | `chrome.storage.local` | Re-blocks automatically; shows your own unblock history |
| Preset toggles and small settings | `chrome.storage.sync` | Follows your Chrome profile if you use Chrome Sync |
| A random install id and licence record | `chrome.storage.local` | Reserved for a future Pro licence check (see below) |

`chrome.storage.sync` is handled by Google as part of Chrome Sync, under your Google account settings. FocusCut keeps only toggles and preferences there, never URLs or unblock reasons.

## What FocusCut does not do

- No analytics, telemetry, crash reporting or tracking of any kind.
- No third-party SDKs and no remote code. All blocking happens locally through Chrome's `declarativeNetRequest` API and content scripts bundled with the extension.
- FocusCut never reads page content to send it anywhere. On YouTube and Instagram it only adds CSS to hide the parts you switched off.

## Network requests FocusCut makes

- **Preset updates (optional).** If the build is configured with a `PRESETS_URL`, FocusCut downloads a JSON file of CSS selectors about once a day. The request carries no cookies, no identifiers and nothing about your browsing. The file is treated as data only and checked against a strict schema before use.
- **Licence (future).** Today the licence service is a local mock that makes no network requests. If accounts are added later, signing in will send only your account credentials and the random install id to the FocusCut licence server, never browsing data. This policy will be updated before that ships.

## Permissions

| Permission | Used for |
| --- | --- |
| `storage` | Saving your settings and rules locally |
| `declarativeNetRequest` | Blocking or redirecting sites before they load |
| `alarms` | Ending focus sessions and re-blocking after a temporary unblock |
| `activeTab` | Reading the current tab's address when you click "Block this site" in the popup |
| Host access to youtube.com and instagram.com | Hiding the parts of those sites you turned off |
| Optional host access to other sites | Requested only when you block a site, so FocusCut can show its own calm page instead of Chrome's error page |

## Deleting your data

Remove the extension, or clear its storage from `chrome://extensions` → FocusCut → Details. Nothing is held anywhere else.

## Contact

Questions? Open an issue in the project repository.
