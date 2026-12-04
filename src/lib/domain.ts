const HOSTNAME_RE =
  /^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)(\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

/**
 * Turn whatever the user typed (or the current tab URL) into a bare registrable-ish
 * domain: "https://www.Reddit.com/r/x" -> "reddit.com". Returns null when it isn't a
 * blockable web host (chrome://, extension pages, garbage input).
 */
export function normalizeDomain(input: string): string | null {
  let s = input.trim().toLowerCase();
  if (!s) return null;
  s = s.replace(/^\*\./, '');
  if (!/^[a-z][a-z0-9+.-]*:\/\//.test(s)) s = `https://${s}`;
  let url: URL;
  try {
    url = new URL(s);
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  const host = url.hostname.replace(/^www\./, '').replace(/\.$/, '');
  return HOSTNAME_RE.test(host) ? host : null;
}

/** Host permission patterns needed to redirect requests for a domain and its subdomains. */
export function originsFor(domain: string): string[] {
  return [`*://${domain}/*`, `*://*.${domain}/*`];
}

/** True if `host` is `domain` or one of its subdomains. */
export function hostMatches(host: string, domain: string): boolean {
  const h = host.toLowerCase().replace(/\.$/, '');
  return h === domain || h.endsWith(`.${domain}`);
}
