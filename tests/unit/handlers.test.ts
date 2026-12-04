import { describe, expect, it } from 'vitest';
import { isTrustedSender, respond } from '@/lib/handlers';
import { getLocal, getSettings } from '@/lib/storage';

const ext = 'chrome-extension://test-extension-id';

describe('message handling', () => {
  it('only trusts FocusCut pages, not content scripts or other extensions', () => {
    expect(isTrustedSender({ id: 'test-extension-id', url: `${ext}/popup.html` })).toBe(true);
    expect(
      isTrustedSender({
        id: 'test-extension-id',
        url: 'https://www.youtube.com/',
        tab: { url: 'https://www.youtube.com/' } as chrome.tabs.Tab,
      }),
    ).toBe(false);
    expect(isTrustedSender({ id: 'other', url: `${ext}/popup.html` })).toBe(false);
  });

  it('wraps results and user errors', async () => {
    expect(await respond({ type: 'addSite', domain: 'reddit.com' })).toEqual({
      ok: true,
      data: 'reddit.com',
    });
    expect(await respond({ type: 'addSite', domain: '???' })).toEqual({
      ok: false,
      error: expect.stringMatching(/not a website/),
    });
  });

  it('updateSettings accepts plain settings only', async () => {
    expect((await respond({ type: 'updateSettings', patch: { frictionMode: 'timer' } })).ok).toBe(
      true,
    );
    expect((await getSettings()).frictionMode).toBe('timer');
    const sneaky = await respond({
      type: 'updateSettings',
      patch: { presetToggles: { youtube: { comments: false } } } as never,
    });
    expect(sneaky.ok).toBe(false);
    const bad = await respond({ type: 'updateSettings', patch: { defaultUnlockMinutes: 60 as 5 } });
    expect(bad.ok).toBe(false);
  });

  it('routes licence actions to the licence service', async () => {
    const res = await respond({ type: 'licence', action: 'signIn' });
    expect(res).toMatchObject({ ok: true, data: { sub: 'mock-user', plan: 'free' } });
    expect((await getLocal('licence'))?.sub).toBe('mock-user');
  });

  it('dev mock plan switch works in development builds', async () => {
    const res = await respond({ type: 'setMockPlan', plan: 'pro' });
    expect(res).toMatchObject({ ok: true, data: { plan: 'pro' } });
  });
});
