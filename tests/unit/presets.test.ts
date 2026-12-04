import { describe, expect, it, vi } from 'vitest';
import { BUNDLED_PRESETS, getActivePresets, mergePresets } from '@/presets';
import { PresetSchema, type Preset } from '@/presets/schema';
import { parseRemotePresets, refreshPresets } from '@/presets/loader';
import { compileCss, matchUrlRule } from '@/lib/hider';
import { buildRules } from '@/lib/rules';
import { setToggle } from '@/lib/toggles';
import { getSettings, setLocal } from '@/lib/storage';
import youtubeScript from '@/entrypoints/youtube.content';
import instagramScript from '@/entrypoints/instagram.content';

const yt = BUNDLED_PRESETS.find((p) => p.id === 'youtube')!;
const ig = BUNDLED_PRESETS.find((p) => p.id === 'instagram')!;

describe('bundled presets', () => {
  it('are valid and content-script matches agree with the JSON', () => {
    expect(BUNDLED_PRESETS.map((p) => p.id)).toEqual(['youtube', 'instagram']);
    expect(youtubeScript.matches).toEqual(yt.matches);
    expect(instagramScript.matches).toEqual(ig.matches);
    expect(youtubeScript.runAt).toBe('document_start');
  });

  it('every toggle does something', () => {
    for (const p of BUNDLED_PRESETS) {
      for (const t of p.toggles) {
        const used = [...p.hideSelectors, ...p.urlRules].some((r) => r.toggle === t.id);
        expect(used, `${p.id}/${t.id}`).toBe(true);
      }
    }
  });

  it('has the YouTube toggles from the brief', () => {
    expect(yt.toggles.map((t) => t.id)).toEqual(
      expect.arrayContaining([
        'shortsShelf',
        'shortsSidebar',
        'homeFeed',
        'recommendations',
        'endScreen',
        'comments',
        'shortsRedirect',
        'shortsBlock',
      ]),
    );
  });

  it('rejects presets referencing unknown toggles', () => {
    const bad = { ...yt, hideSelectors: [{ toggle: 'nope', selectors: ['x'] }] };
    expect(PresetSchema.safeParse(bad).success).toBe(false);
  });

  it('URL rule regexes match the whole URL (DNR substitutes only the match)', () => {
    for (const p of BUNDLED_PRESETS) {
      for (const r of p.urlRules) expect(r.regex.endsWith('$'), r.id).toBe(true);
    }
  });
});

describe('compileCss', () => {
  it('is empty when nothing is enabled', () => {
    expect(compileCss(yt, {}, '/')).toBe('');
  });

  it('only includes enabled toggles', () => {
    const css = compileCss(yt, { youtube: { comments: true } }, '/watch');
    expect(css).toContain('ytd-comments#comments{display:none!important}');
    expect(css).not.toContain('reel-shelf');
  });

  it('applies path-scoped selectors only on matching paths (Instagram DMs stay visible)', () => {
    const toggles = { instagram: { feed: true } };
    expect(compileCss(ig, toggles, '/')).toContain('main[role="main"]');
    expect(compileCss(ig, toggles, '/direct/inbox/')).toBe('');
  });
});

describe('URL rules', () => {
  const on = (t: Record<string, boolean>) => ({ youtube: t });

  it('redirects /shorts/ID to the watch page', () => {
    expect(
      matchUrlRule(
        yt,
        on({ shortsRedirect: true }),
        'https://www.youtube.com/shorts/abc_-1?feature=x',
      ),
    ).toEqual({ type: 'redirect', url: 'https://www.youtube.com/watch?v=abc_-1' });
  });

  it('block wins over redirect', () => {
    expect(
      matchUrlRule(
        yt,
        on({ shortsRedirect: true, shortsBlock: true }),
        'https://www.youtube.com/shorts/abc',
      ),
    ).toEqual({ type: 'block' });
  });

  it('leaves other URLs alone', () => {
    expect(
      matchUrlRule(yt, on({ shortsRedirect: true }), 'https://www.youtube.com/watch?v=1'),
    ).toBeNull();
    expect(
      matchUrlRule(ig, { instagram: { reels: true } }, 'https://www.instagram.com/direct/inbox/'),
    ).toBeNull();
  });

  it('Instagram /reels/ feed goes to DMs', () => {
    expect(
      matchUrlRule(ig, { instagram: { reels: true } }, 'https://www.instagram.com/reels/'),
    ).toEqual({
      type: 'redirect',
      url: 'https://www.instagram.com/direct/inbox/',
    });
  });

  it('DNR rules carry the same regex and substitution', () => {
    const rules = buildRules({
      blocklist: [],
      unlocks: {},
      presets: [yt],
      toggles: on({ shortsRedirect: true, shortsBlock: true }),
      redirectable: new Set(),
      blockedPageUrl: 'chrome-extension://x/blocked.html',
      now: 0,
    });
    expect(rules).toHaveLength(2);
    expect(rules[0]?.action.redirect?.regexSubstitution).toBe(
      'chrome-extension://x/blocked.html?preset=youtube#\\0',
    );
    expect(rules[1]?.action.redirect?.regexSubstitution).toBe(
      'https://www.youtube.com/watch?v=\\2',
    );
    expect(rules[0]?.condition.requestDomains).toEqual(['youtube.com']);
  });
});

describe('remote presets', () => {
  const newer: Preset = {
    ...yt,
    version: yt.version + 1,
    matches: ['*://*/*'],
    domains: ['evil.com'],
  };

  it('newer versions override bundled ones, but matches/domains stay pinned', () => {
    const [m] = mergePresets([yt], [newer]);
    expect(m?.version).toBe(yt.version + 1);
    expect(m?.matches).toEqual(yt.matches);
    expect(m?.domains).toEqual(yt.domains);
  });

  it('older or unknown presets are ignored', () => {
    expect(mergePresets([yt], [{ ...yt, version: yt.version }])[0]).toBe(yt);
    expect(mergePresets([yt], [{ ...yt, id: 'other', version: 99 }])).toEqual([yt]);
  });

  it('parses bundles and drops invalid entries individually', () => {
    expect(parseRemotePresets({ presets: [newer] })).toHaveLength(1);
    expect(parseRemotePresets([newer, { id: 'broken' }])).toHaveLength(1);
    expect(parseRemotePresets('nope')).toEqual([]);
  });

  it('refreshPresets caches validated data and getActivePresets uses it', async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ presets: [newer] })));
    expect(await refreshPresets('https://presets.test/p.json', fetchImpl)).toEqual({
      updated: ['youtube'],
    });
    const active = await getActivePresets();
    expect(active.find((p) => p.id === 'youtube')?.version).toBe(yt.version + 1);
  });

  it('falls back to the bundled copy on network errors or junk', async () => {
    const boom = vi.fn(async () => {
      throw new Error('offline');
    });
    expect(await refreshPresets('https://presets.test/p.json', boom)).toEqual({
      skipped: 'offline',
    });
    const junk = vi.fn(async () => new Response('{"presets": 5}'));
    await refreshPresets('https://presets.test/p.json', junk);
    expect(await getActivePresets()).toEqual(BUNDLED_PRESETS);
    expect(await refreshPresets('')).toEqual({ skipped: 'PRESETS_URL not configured' });
  });
});

describe('setToggle', () => {
  it('stores toggles in sync settings', async () => {
    await setToggle('youtube', 'comments', true);
    expect((await getSettings()).presetToggles).toEqual({ youtube: { comments: true } });
  });

  it('rejects unknown toggles', async () => {
    await expect(setToggle('youtube', 'nope', true)).rejects.toThrow(/Unknown/);
  });

  it('cannot turn a block off during a session, but can turn one on', async () => {
    await setToggle('youtube', 'comments', true);
    await setLocal('session', { startedAt: Date.now(), endsAt: Date.now() + 60_000, minutes: 1 });
    await expect(setToggle('youtube', 'comments', false)).rejects.toThrow(/focus session/);
    await expect(setToggle('youtube', 'homeFeed', true)).resolves.toBeUndefined();
  });
});
