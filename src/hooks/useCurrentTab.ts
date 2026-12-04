import { useEffect, useState } from 'react';
import { normalizeDomain } from '@/lib/domain';

export interface CurrentTab {
  /** Normalised domain of the page, or null if it can't be blocked. */
  domain: string | null;
  tabId: number | null;
  /** The tab's http(s) URL; null on FocusCut's own blocked page or non-web pages. */
  url: string | null;
}

/** The active tab. Its URL is readable thanks to activeTab when the popup is opened. */
export function useCurrentTab(): CurrentTab {
  const [state, setState] = useState<CurrentTab>({ domain: null, tabId: null, url: null });
  useEffect(() => {
    void chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
      const raw = tab?.url ?? '';
      // On our own blocked page, the original URL is in the fragment.
      const onBlockedPage = raw.startsWith(chrome.runtime.getURL('/blocked.html'));
      const pageUrl = onBlockedPage ? decodeURIComponent(raw.split('#')[1] ?? '') : raw;
      setState({
        domain: pageUrl ? normalizeDomain(pageUrl) : null,
        tabId: tab?.id ?? null,
        url: !onBlockedPage && /^https?:/.test(raw) ? raw : null,
      });
    });
  }, []);
  return state;
}
