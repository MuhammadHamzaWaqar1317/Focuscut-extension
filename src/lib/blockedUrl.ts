import { normalizeDomain } from './domain';

/** blocked.html#<original url>  ->  { url, domain } (url is only kept if it is http(s)). */
export function parseBlockedHash(hash: string): { url: string | null; domain: string | null } {
  const raw = hash.replace(/^#/, '');
  let url: string | null = null;
  try {
    const u = new URL(raw);
    if (u.protocol === 'http:' || u.protocol === 'https:') url = u.href;
  } catch {
    // not a URL
  }
  return { url, domain: url ? normalizeDomain(url) : null };
}
