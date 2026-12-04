import { defineBackground } from 'wxt/utils/define-background';
import { ensureInstallId } from '@/lib/installId';
import { licenceService } from '@/lib/licence';
import { syncRules } from '@/lib/dnr';
import { reblock } from '@/lib/reblock';
import { isTrustedSender, respond } from '@/lib/handlers';
import type { Request } from '@/lib/messages';
import { getLocal, setLocal, SETTINGS_KEY } from '@/lib/storage';
import { originsFor } from '@/lib/domain';
import { reconcileSession, SESSION_END_ALARM, SESSION_TICK_ALARM } from '@/lib/session';
import { reconcileUnlocks, RELOCK_ALARM_PREFIX } from '@/lib/unlock';
import { PRESETS_ALARM, PRESETS_REFRESH_MINUTES, refreshPresets } from '@/presets/loader';

/** Storage keys whose changes affect DNR rules. */
const RULE_KEYS = new Set(['blocklist', 'unlocks', 'presetsCache', SETTINGS_KEY]);

export default defineBackground(() => {
  // All listeners are registered synchronously so a restarted worker receives the waking event.
  chrome.runtime.onInstalled.addListener(async () => {
    await ensureInstallId();
    // Materialise a licence so canUse() always has something to read.
    await setLocal('licence', await licenceService.getLicence());
    await syncRules();
    await reconcileSession();
    await reconcileUnlocks();
    await chrome.alarms.create(PRESETS_ALARM, {
      delayInMinutes: 1,
      periodInMinutes: PRESETS_REFRESH_MINUTES,
    });
  });

  chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === PRESETS_ALARM) void refreshPresets();
    if (alarm.name === SESSION_END_ALARM || alarm.name === SESSION_TICK_ALARM) {
      void reconcileSession();
    }
    // Re-block: drop the expired unlock, rebuild rules and move open tabs to the blocked page.
    if (alarm.name.startsWith(RELOCK_ALARM_PREFIX))
      void reconcileUnlocks().then((expired) => reblock(expired));
  });

  chrome.runtime.onStartup.addListener(() => {
    void reconcileSession();
    void reconcileUnlocks().then((expired) => reblock(expired));
  });

  chrome.storage.onChanged.addListener((changes) => {
    if (Object.keys(changes).some((k) => RULE_KEYS.has(k))) void syncRules();
  });

  // Granting host access later (e.g. after the popup closed mid-prompt) upgrades hard blocks to redirects.
  // Also re-block tabs on sites that just became reachable, e.g. the tab the user blocked
  // from the popup if the popup closed during the permission prompt.
  chrome.permissions.onAdded.addListener(
    (p) =>
      void getLocal('blocklist').then((list) =>
        reblock(
          list
            .map((s) => s.domain)
            .filter((d) => originsFor(d).some((o) => p.origins?.includes(o))),
        ),
      ),
  );
  chrome.permissions.onRemoved.addListener(() => void syncRules());

  chrome.runtime.onMessage.addListener((msg: Request, sender, sendResponse) => {
    if (!isTrustedSender(sender)) return false;
    void respond(msg).then(sendResponse);
    return true; // async response
  });
});
