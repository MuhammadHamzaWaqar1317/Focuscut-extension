import { useEffect, useState } from 'react';
import { normalizeDomain } from '@/lib/domain';

/** Domain of the active tab. Readable thanks to activeTab when the popup is opened. */
export function useCurrentDomain(): string | null {
  const [domain, setDomain] = useState<string | null>(null);
  useEffect(() => {
    void chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
      let url = tab?.url ?? '';
      // On our own blocked page, the original URL is in the fragment.
      if (url.startsWith(chrome.runtime.getURL('/blocked.html'))) {
        url = decodeURIComponent(url.split('#')[1] ?? '');
      }
      setDomain(url ? normalizeDomain(url) : null);
    });
  }, []);
  return domain;
}
