import { describe, expect, it } from 'vitest';
import { buildRules } from '@/lib/rules';
import type { Preset } from '@/presets/schema';

const base = {
  blocklist: [],
  unlocks: {},
  presets: [],
  toggles: {},
  redirectable: new Set(['reddit.com', 'a.com', 'b.com']),
  blockedPageUrl: 'chrome-extension://abc/blocked.html',
  now: 1_000,
};

describe('buildRules', () => {
  it('redirects blocked sites to blocked.html with the URL in the fragment', () => {
    const rules = buildRules({
      ...base,
      blocklist: [{ domain: 'reddit.com', addedAt: 0 }],
    });
    expect(rules).toHaveLength(1);
    expect(rules[0]).toMatchObject({
      id: 1,
      condition: {
        requestDomains: ['reddit.com'],
        resourceTypes: ['main_frame'],
        regexFilter: '^.+$',
      },
      action: {
        type: 'redirect',
        redirect: { regexSubstitution: 'chrome-extension://abc/blocked.html#\\0' },
      },
    });
  });

  it('falls back to a hard block without host permission', () => {
    const [r] = buildRules({
      ...base,
      blocklist: [{ domain: 'x.com', addedAt: 0 }],
    });
    expect(r?.action.type).toBe('block');
    expect(r?.condition.regexFilter).toBeUndefined();
  });

  it('skips sites with an active unlock, keeps expired ones', () => {
    const blocklist = [
      { domain: 'a.com', addedAt: 0 },
      { domain: 'b.com', addedAt: 0 },
    ];
    const rules = buildRules({ ...base, blocklist, unlocks: { 'a.com': 5_000, 'b.com': 500 } });
    expect(rules.map((r) => r.condition.requestDomains)).toEqual([['b.com']]);
  });

  it('adds preset URL rules only for enabled toggles, with unique ids', () => {
    const preset: Preset = {
      id: 'yt',
      name: 'YT',
      version: 1,
      matches: ['*://*.youtube.com/*'],
      domains: ['youtube.com'],
      urlRules: [
        {
          id: 'shorts',
          toggle: 'shorts',
          regex: '^https://www\\.youtube\\.com/shorts/([^/?#]+)',
          action: { type: 'redirect', substitution: 'https://www.youtube.com/watch?v=\\1' },
        },
      ],
      hideSelectors: [],
      toggles: [{ id: 'shorts', label: 'Shorts', default: false }],
    };
    expect(buildRules({ ...base, presets: [preset] })).toHaveLength(0);
    const rules = buildRules({
      ...base,
      blocklist: [{ domain: 'a.com', addedAt: 0 }],
      presets: [preset],
      toggles: { yt: { shorts: true } },
    });
    expect(rules.map((r) => r.id)).toEqual([1, 2]);
    expect(rules[1]?.action.redirect?.regexSubstitution).toBe(
      'https://www.youtube.com/watch?v=\\1',
    );
  });

  it('honours toggle defaults from the preset', () => {
    const preset = {
      id: 'p',
      name: 'P',
      version: 1,
      matches: ['*://*/*'],
      domains: ['p.com'],
      urlRules: [{ id: 'r', toggle: 't', regex: '.*', action: { type: 'block' as const } }],
      hideSelectors: [],
      toggles: [{ id: 't', label: 'T', default: true }],
    };
    expect(buildRules({ ...base, presets: [preset] })).toHaveLength(1);
    expect(buildRules({ ...base, presets: [preset], toggles: { p: { t: false } } })).toHaveLength(
      0,
    );
  });
});
