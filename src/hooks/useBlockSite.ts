import { useCallback } from 'react';
import { normalizeDomain, originsFor } from '@/lib/domain';
import { act, setNotice } from '@/store/extSlice';
import { useAppDispatch } from '@/store/hooks';

export interface TabToBlock {
  tabId: number;
  url: string;
}

/**
 * Must be called directly from a click handler: chrome.permissions.request needs the user
 * gesture, so it is started before anything is awaited. The site is added regardless; if host
 * access is declined it is hard-blocked instead of redirected to the calm blocked page.
 *
 * When `tab` is given (the popup's "Block this site"), that tab is moved to the blocked page
 * straight away. This needs no permission, so it works even if site access was declined.
 * If the popup closes during the permission prompt, the background still re-blocks open tabs
 * once access is granted (permissions.onAdded).
 */
export function useBlockSite() {
  const dispatch = useAppDispatch();
  return useCallback(
    async (input: string, tab?: TabToBlock): Promise<boolean> => {
      const domain = normalizeDomain(input);
      const permission = domain
        ? chrome.permissions.request({ origins: originsFor(domain) }).catch(() => false)
        : Promise.resolve(false);
      const result = await dispatch(act({ type: 'addSite', domain: domain ?? input }));
      if (act.rejected.match(result)) return false;
      const granted = await permission;
      if (tab) {
        await chrome.tabs
          .update(tab.tabId, { url: `${chrome.runtime.getURL('/blocked.html')}#${tab.url}` })
          .catch(() => undefined); // tab may have closed
      }
      if (!granted) {
        dispatch(
          setNotice(
            `${domain} is blocked. Without site access, future visits show Chrome’s error page instead of FocusCut’s.`,
          ),
        );
      }
      return true;
    },
    [dispatch],
  );
}
