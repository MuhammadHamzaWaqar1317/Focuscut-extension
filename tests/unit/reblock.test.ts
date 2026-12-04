import { describe, expect, it } from 'vitest';
import { originsFor } from '@/lib/domain';
import { reblock } from '@/lib/reblock';
import { respond } from '@/lib/handlers';
import { setLocal } from '@/lib/storage';
import { reconcileUnlocks } from '@/lib/unlock';
import { chromeMock } from './chromeMock';

const BLOCKED = 'chrome-extension://test-extension-id/blocked.html#';

async function setup() {
  const c = chromeMock();
  await setLocal('blocklist', [{ domain: 'reddit.com', addedAt: 0 }]);
  await chrome.permissions.request({ origins: originsFor('reddit.com') });
  c._test.openTabs.push(
    { id: 1, url: 'https://www.reddit.com/r/programming?sort=top' },
    { id: 2, url: 'https://example.com/' },
  );
  return c._test.openTabs;
}

describe('re-blocking open tabs', () => {
  it('moves open tabs to the blocked page when an unblock expires', async () => {
    const tabs = await setup();
    const now = Date.now();
    await setLocal('unlocks', { 'reddit.com': now - 1 });
    const expired = await reconcileUnlocks(now);
    expect(expired).toEqual(['reddit.com']);
    await reblock(expired, now);
    expect(tabs[0]?.url).toBe(`${BLOCKED}https://www.reddit.com/r/programming?sort=top`);
    expect(tabs[1]?.url).toBe('https://example.com/');
  });

  it('leaves tabs alone while the site is still unblocked', async () => {
    const tabs = await setup();
    await setLocal('unlocks', { 'reddit.com': Date.now() + 60_000 });
    await reblock(['reddit.com']);
    expect(tabs[0]?.url).toContain('reddit.com/r/programming');
  });

  it('"Block now" re-blocks open tabs immediately', async () => {
    const tabs = await setup();
    await setLocal('unlocks', { 'reddit.com': Date.now() + 60_000 });
    expect((await respond({ type: 'relock', domain: 'reddit.com' })).ok).toBe(true);
    expect(tabs[0]?.url).toMatch(/^chrome-extension:.*blocked\.html#/);
  });

  it('starting a focus session re-blocks tabs of unblocked sites', async () => {
    const tabs = await setup();
    await setLocal('unlocks', { 'reddit.com': Date.now() + 60_000 });
    expect((await respond({ type: 'startSession', minutes: 25 })).ok).toBe(true);
    expect(tabs[0]?.url).toMatch(/blocked\.html#/);
  });

  it('blocking a site also blocks tabs already open on it', async () => {
    const c = chromeMock();
    await chrome.permissions.request({ origins: originsFor('reddit.com') });
    c._test.openTabs.push({ id: 7, url: 'https://old.reddit.com/r/all' });
    expect((await respond({ type: 'addSite', domain: 'reddit.com' })).ok).toBe(true);
    expect(c._test.openTabs[0]?.url).toBe(`${BLOCKED}https://old.reddit.com/r/all`);
  });

  it('cannot find tabs on hard-blocked sites (no host access) and does not fail', async () => {
    await setLocal('blocklist', [{ domain: 'reddit.com', addedAt: 0 }]);
    chromeMock()._test.openTabs.push({ id: 1, url: 'https://reddit.com/' });
    await expect(reblock(['reddit.com'])).resolves.toBeUndefined();
    expect(chromeMock()._test.openTabs[0]?.url).toBe('https://reddit.com/');
  });
});
