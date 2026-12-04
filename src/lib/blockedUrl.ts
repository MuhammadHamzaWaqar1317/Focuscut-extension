import { normalizeDomain } from './domain';

export interface BlockedTarget {
  url: string | null;
  domain: string | null;
  /** Set when a partial-site preset (not the site blocklist) blocked the page. */
  presetId: string | null;
}

/** blocked.html[?preset=id]#<original url>  ->  target (url is only kept if it is http(s)). */
export function parseBlockedLocation(search: string, hash: string): BlockedTarget {
  const raw = hash.replace(/^#/, '');
  let url: string | null = null;
  try {
    const u = new URL(raw);
    if (u.protocol === 'http:' || u.protocol === 'https:') url = u.href;
  } catch {
    // not a URL
  }
  const presetId = new URLSearchParams(search).get('preset');
  return { url, domain: url ? normalizeDomain(url) : null, presetId: presetId || null };
}
