import { useCallback } from 'react';
import { normalizeDomain, originsFor } from '@/lib/domain';
import { act, setNotice } from '@/store/extSlice';
import { useAppDispatch } from '@/store/hooks';

/**
 * Must be called directly from a click handler: chrome.permissions.request needs the user
 * gesture, so it is started before anything is awaited. The site is added regardless; if host
 * access is declined it is hard-blocked instead of redirected to the calm blocked page.
 * (If the popup closes during the prompt, the background upgrades the rule on permissions.onAdded.)
 */
export function useBlockSite() {
  const dispatch = useAppDispatch();
  return useCallback(
    async (input: string): Promise<boolean> => {
      const domain = normalizeDomain(input);
      const permission = domain
        ? chrome.permissions.request({ origins: originsFor(domain) }).catch(() => false)
        : Promise.resolve(false);
      const result = await dispatch(act({ type: 'addSite', domain: domain ?? input }));
      if (act.rejected.match(result)) return false;
      if (!(await permission)) {
        dispatch(
          setNotice(
            `${domain} is blocked. Without site access Chrome shows its own error page instead of FocusCut’s.`,
          ),
        );
      }
      return true;
    },
    [dispatch],
  );
}
