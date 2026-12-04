import { normalizeDomain } from './domain';
import { siteLimit } from './features';
import { UserError } from './messages';
import { activeSession } from './session';
import { getLocal, updateLocal } from './storage';
import type { BlockedSite } from './schemas';

export async function addSite(input: string, now = Date.now()) {
  const domain = normalizeDomain(input);
  if (!domain) throw new UserError(`"${input}" is not a website FocusCut can block.`);
  const [list, licence] = await Promise.all([getLocal('blocklist'), getLocal('licence')]);
  if (list.some((s) => s.domain === domain)) return domain;
  const limit = siteLimit(licence);
  if (list.length >= limit) {
    throw new UserError(
      `The free plan blocks up to ${limit} sites. Upgrade to Pro for unlimited sites.`,
    );
  }
  const site: BlockedSite = { domain, addedAt: now };
  await updateLocal('blocklist', (l) => [...l, site]);
  return domain;
}

export async function removeSite(domain: string, now = Date.now()) {
  if (await activeSession(now)) {
    throw new UserError('Blocks can’t be removed during a focus session.');
  }
  await updateLocal('blocklist', (l) => l.filter((s) => s.domain !== domain));
  await updateLocal('unlocks', (u) => {
    const { [domain]: _removed, ...rest } = u;
    return rest;
  });
}
