import { describe, expect, it } from 'vitest';
import { parseBlockedHash } from '@/lib/blockedUrl';
import { formatDuration } from '@/lib/time';

describe('parseBlockedHash', () => {
  it('extracts URL and domain, keeping query and fragment intact', () => {
    expect(parseBlockedHash('#https://www.reddit.com/r/a?b=1&c=2#top')).toEqual({
      url: 'https://www.reddit.com/r/a?b=1&c=2#top',
      domain: 'reddit.com',
    });
  });
  it('rejects non-web URLs', () => {
    expect(parseBlockedHash('#javascript:alert(1)')).toEqual({ url: null, domain: null });
    expect(parseBlockedHash('')).toEqual({ url: null, domain: null });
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
