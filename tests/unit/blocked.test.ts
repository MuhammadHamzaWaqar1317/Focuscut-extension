import { describe, expect, it } from 'vitest';
import { parseBlockedLocation } from '@/lib/blockedUrl';
import { formatDuration } from '@/lib/time';

describe('parseBlockedLocation', () => {
  it('extracts URL and domain, keeping query and fragment intact', () => {
    expect(parseBlockedLocation('', '#https://www.reddit.com/r/a?b=1&c=2#top')).toEqual({
      url: 'https://www.reddit.com/r/a?b=1&c=2#top',
      domain: 'reddit.com',
      presetId: null,
    });
  });
  it('rejects non-web URLs', () => {
    expect(parseBlockedLocation('', '#javascript:alert(1)')).toEqual({
      url: null,
      domain: null,
      presetId: null,
    });
    expect(parseBlockedLocation('', '')).toEqual({ url: null, domain: null, presetId: null });
  });
});

describe('formatDuration', () => {
  it.each([
    [0, '0:00'],
    [61_000, '1:01'],
    [25 * 60_000, '25:00'],
    [3_723_000, '1:02:03'],
    [-5, '0:00'],
  ])('%i ms -> %s', (ms, out) => expect(formatDuration(ms)).toBe(out));
});

describe('preset blocks', () => {
  it('reads the preset id from the query', () => {
    expect(
      parseBlockedLocation('?preset=youtube', '#https://www.youtube.com/shorts/abc').presetId,
    ).toBe('youtube');
  });
});
