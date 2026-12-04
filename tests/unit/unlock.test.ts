import { describe, expect, it } from 'vitest';
import { randomSentence, sentenceMatches } from '@/lib/friction';
import {
  beginUnlock,
  FRICTION_WAIT_MS,
  reconcileUnlocks,
  RELOCK_ALARM_PREFIX,
  relockSite,
  unlockSite,
} from '@/lib/unlock';
import { syncRules } from '@/lib/dnr';
import { getLocal, setLocal, updateSettings } from '@/lib/storage';
import { chromeMock } from './chromeMock';

const T0 = 1_700_000_000_000;
const reason = 'Need the docs for my assignment';

async function blocked(domain = 'reddit.com') {
  await setLocal('blocklist', [{ domain, addedAt: 0 }]);
}

describe('friction sentence', () => {
  it('generates varied multi-word sentences', () => {
    const a = randomSentence();
    expect(a.split(' ').length).toBeGreaterThanOrEqual(8);
    const many = new Set(Array.from({ length: 20 }, () => randomSentence()));
    expect(many.size).toBeGreaterThan(10);
  });

  it('matching ignores case and extra whitespace only', () => {
    expect(sentenceMatches('the calm river', '  The   CALM river ')).toBe(true);
    expect(sentenceMatches('the calm river', 'the calm rive')).toBe(false);
  });
});

describe('unlock flow', () => {
  it('timer method requires the full 30 seconds measured by the background', async () => {
    await blocked();
    await beginUnlock('reddit.com', T0);
    const req = { domain: 'reddit.com', minutes: 10, reason, method: 'timer' as const };
    await expect(unlockSite(req, T0 + FRICTION_WAIT_MS - 1)).rejects.toThrow(/30 seconds/);
    const until = await unlockSite(req, T0 + FRICTION_WAIT_MS);
    expect(until).toBe(T0 + FRICTION_WAIT_MS + 10 * 60_000);
  });

  it('sentence method requires the exact sentence issued by the background', async () => {
    await blocked();
    const { sentence } = await beginUnlock('reddit.com', T0);
    const req = { domain: 'reddit.com', minutes: 5, reason, method: 'sentence' as const };
    await expect(unlockSite({ ...req, typed: 'nope' }, T0 + 1)).rejects.toThrow(/match/);
    await expect(unlockSite({ ...req, typed: sentence }, T0 + 1)).resolves.toBeGreaterThan(T0);
  });

  it('a challenge is single-use', async () => {
    await blocked();
    const { sentence } = await beginUnlock('reddit.com', T0);
    const req = {
      domain: 'reddit.com',
      minutes: 5,
      reason,
      method: 'sentence' as const,
      typed: sentence,
    };
    await unlockSite(req, T0 + 1);
    await expect(unlockSite(req, T0 + 2)).rejects.toThrow(/Start the unblock again/);
  });

  it('requires a reason and a 5/10/15 minute duration', async () => {
    await blocked();
    await beginUnlock('reddit.com', T0);
    const base = { domain: 'reddit.com', method: 'timer' as const };
    const later = T0 + FRICTION_WAIT_MS;
    await expect(unlockSite({ ...base, minutes: 10, reason: ' ok ' }, later)).rejects.toThrow(
      /reason/,
    );
    await expect(unlockSite({ ...base, minutes: 30, reason }, later)).rejects.toThrow(
      /5, 10 or 15/,
    );
  });

  it('respects the friction mode setting', async () => {
    await blocked();
    await updateSettings({ frictionMode: 'sentence' });
    await beginUnlock('reddit.com', T0);
    await expect(
      unlockSite({ domain: 'reddit.com', minutes: 5, reason, method: 'timer' }, T0 + 60_000),
    ).rejects.toThrow(/turned off/);
  });

  it('is impossible during a focus session', async () => {
    await blocked();
    await setLocal('session', { startedAt: T0, endsAt: T0 + 3_600_000, minutes: 60 });
    await expect(beginUnlock('reddit.com', T0 + 1)).rejects.toThrow(/focus session/);
  });

  it('only unlocks sites that are blocked', async () => {
    await expect(beginUnlock('example.com', T0)).rejects.toThrow(/isn’t blocked/);
  });

  it('stores the reason locally, lifts the rule, and re-blocks when the alarm fires', async () => {
    await blocked();
    await chrome.permissions.request({ origins: ['*://reddit.com/*', '*://*.reddit.com/*'] });
    await syncRules(T0);
    expect(await chrome.declarativeNetRequest.getDynamicRules()).toHaveLength(1);

    await beginUnlock('reddit.com', T0);
    const until = await unlockSite(
      { domain: 'reddit.com', minutes: 15, reason, method: 'timer' },
      T0 + FRICTION_WAIT_MS,
    );
    expect(await getLocal('reasons')).toEqual([
      { domain: 'reddit.com', reason, at: T0 + FRICTION_WAIT_MS, minutes: 15, method: 'timer' },
    ]);
    await syncRules(T0 + FRICTION_WAIT_MS);
    expect(await chrome.declarativeNetRequest.getDynamicRules()).toHaveLength(0);
    expect(chromeMock()._test.alarms.get(RELOCK_ALARM_PREFIX + 'reddit.com')?.scheduledTime).toBe(
      until,
    );

    // Alarm fires: the worker reconciles from storage alone.
    await reconcileUnlocks(until);
    await syncRules(until);
    expect(await getLocal('unlocks')).toEqual({});
    expect(await chrome.declarativeNetRequest.getDynamicRules()).toHaveLength(1);
  });

  it('relock ends an unlock early', async () => {
    await blocked();
    await setLocal('unlocks', { 'reddit.com': Date.now() + 60_000 });
    await relockSite('reddit.com');
    expect(await getLocal('unlocks')).toEqual({});
  });

  it('reconcile re-arms alarms for unlocks that are still running', async () => {
    await setLocal('unlocks', { 'reddit.com': T0 + 60_000 });
    await reconcileUnlocks(T0);
    expect(chromeMock()._test.alarms.has(RELOCK_ALARM_PREFIX + 'reddit.com')).toBe(true);
  });
});
