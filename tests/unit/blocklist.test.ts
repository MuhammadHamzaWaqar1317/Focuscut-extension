import { describe, expect, it } from 'vitest';
import { normalizeDomain, hostMatches, originsFor } from '@/lib/domain';
import { addSite, removeSite } from '@/lib/blocklist';
import { syncRules } from '@/lib/dnr';
import { MockLicenceService } from '@/lib/licence';
import { getLocal, setLocal } from '@/lib/storage';

describe('normalizeDomain', () => {
  it.each([
    ['reddit.com', 'reddit.com'],
    ['https://www.Reddit.com/r/foo?x=1', 'reddit.com'],
    ['*.news.ycombinator.com', 'news.ycombinator.com'],
    ['  twitter.com/  ', 'twitter.com'],
    ['http://localhost:3000', null],
    ['chrome://extensions', null],
    ['not a domain', null],
    ['', null],
  ])('%s -> %s', (input, expected) => {
    expect(normalizeDomain(input)).toBe(expected);
  });

  it('hostMatches covers subdomains only on label boundaries', () => {
    expect(hostMatches('m.reddit.com', 'reddit.com')).toBe(true);
    expect(hostMatches('notreddit.com', 'reddit.com')).toBe(false);
  });
});

describe('blocklist', () => {
  it('adds normalised, de-duplicated sites', async () => {
    await addSite('https://www.reddit.com/r/x');
    await addSite('reddit.com');
    expect((await getLocal('blocklist')).map((s) => s.domain)).toEqual(['reddit.com']);
  });

  it('hard-blocks without host permission, redirects once granted', async () => {
    await addSite('reddit.com');
    await syncRules();
    let [rule] = await chrome.declarativeNetRequest.getDynamicRules();
    expect(rule?.action.type).toBe('block');

    await chrome.permissions.request({ origins: originsFor('reddit.com') });
    await syncRules();
    [rule] = await chrome.declarativeNetRequest.getDynamicRules();
    expect(rule?.action.type).toBe('redirect');
    expect(rule?.action.redirect?.regexSubstitution).toContain('blocked.html#');
  });

  it('enforces the free limit of 5, lifted on pro', async () => {
    for (const d of ['a.com', 'b.com', 'c.com', 'd.com', 'e.com']) await addSite(d);
    await expect(addSite('f.com')).rejects.toThrow(/up to 5 sites/);
    await new MockLicenceService().setMockPlan('pro');
    await expect(addSite('f.com')).resolves.toBe('f.com');
  });

  it('cannot remove sites during a focus session', async () => {
    await addSite('a.com');
    await setLocal('session', { startedAt: Date.now(), endsAt: Date.now() + 60_000, minutes: 1 });
    await expect(removeSite('a.com')).rejects.toThrow(/focus session/);
    await setLocal('session', null);
    await removeSite('a.com');
    expect(await getLocal('blocklist')).toEqual([]);
  });

  it('rejects junk input', async () => {
    await expect(addSite('chrome://settings')).rejects.toThrow(/not a website/);
  });

  it('syncRules replaces stale rules atomically', async () => {
    await addSite('a.com');
    await syncRules();
    await removeSite('a.com');
    await syncRules();
    expect(await chrome.declarativeNetRequest.getDynamicRules()).toEqual([]);
  });
});
