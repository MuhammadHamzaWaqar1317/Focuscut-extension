import { buildRules } from './rules';
import { getLocal, getSettings } from './storage';
import { originsFor } from './domain';
import { getActivePresets } from '@/presets';

/** Which blocked domains we may redirect (host permission granted at runtime or in the manifest). */
async function redirectableDomains(domains: string[]): Promise<Set<string>> {
  const checks = await Promise.all(
    domains.map(
      async (d) => [d, await chrome.permissions.contains({ origins: originsFor(d) })] as const,
    ),
  );
  return new Set(checks.filter(([, ok]) => ok).map(([d]) => d));
}

let queue: Promise<unknown> = Promise.resolve();

/**
 * Reconcile chrome.declarativeNetRequest dynamic rules with stored state.
 * Idempotent and serialised, so it is safe to call from any event: install,
 * startup, alarms and storage changes. Because DNR rules persist across
 * service-worker restarts, blocking keeps working while the worker sleeps.
 */
export function syncRules(now = Date.now()): Promise<void> {
  const run = queue.then(async () => {
    const [blocklist, unlocks, settings, presets, existing] = await Promise.all([
      getLocal('blocklist'),
      getLocal('unlocks'),
      getSettings(),
      getActivePresets(),
      chrome.declarativeNetRequest.getDynamicRules(),
    ]);
    const redirectable = await redirectableDomains(blocklist.map((s) => s.domain));
    const addRules = buildRules({
      redirectable,
      blocklist,
      unlocks,
      presets,
      toggles: settings.presetToggles,
      blockedPageUrl: chrome.runtime.getURL('/blocked.html'),
      now,
    });
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: existing.map((r) => r.id),
      addRules,
    });
  });
  queue = run.catch((err) => console.error('[FocusCut] syncRules failed', err));
  return run;
}
