import { originsFor } from './domain';
import { syncRules } from './dnr';
import { isUnlocked } from './rules';
import { getLocal } from './storage';

/**
 * Re-apply blocking for `domains` and send any tab already open on them to the blocked page.
 * DNR only stops new navigations, so without this an expired unblock would keep working
 * until the user reloads.
 *
 * Needs no "tabs" permission: tabs.query by URL works for sites FocusCut has host access to,
 * which are exactly the sites it can redirect. Hard-blocked sites (access declined) can't be
 * found this way and are blocked on their next navigation instead.
 */
export async function reblock(domains: string[], now = Date.now()): Promise<void> {
  await syncRules(now);
  if (domains.length === 0) return;

  const [blocklist, unlocks] = await Promise.all([getLocal('blocklist'), getLocal('unlocks')]);
  const targets = domains.filter(
    (d) => blocklist.some((s) => s.domain === d) && !isUnlocked(unlocks, d, now),
  );
  if (targets.length === 0) return;

  const tabs = await chrome.tabs.query({ url: targets.flatMap(originsFor) });
  const page = chrome.runtime.getURL('/blocked.html');
  await Promise.all(
    tabs.map(async (tab) => {
      if (tab.id === undefined || !tab.url?.startsWith('http')) return;
      try {
        await chrome.tabs.update(tab.id, { url: `${page}#${tab.url}` });
      } catch {
        // Tab closed in the meantime.
      }
    }),
  );
}
