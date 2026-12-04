import { getLocal } from './storage';
import type { Feature, Licence } from './schemas';

/** Max custom blocked sites on the free plan. */
export const FREE_SITE_LIMIT = 5;

/** Pure check, handy for UI that already holds the licence. */
export function licenceAllows(
  licence: Licence | null,
  feature: Feature,
  now = Date.now(),
): boolean {
  if (!licence || licence.plan !== 'pro') return false;
  if (licence.exp !== 0 && licence.exp * 1000 < now) return false;
  return licence.features.includes(feature);
}

/** Single entry point for gating Pro features. Reads the stored licence. */
export async function canUse(feature: Feature): Promise<boolean> {
  return licenceAllows(await getLocal('licence'), feature);
}

export function siteLimit(licence: Licence | null): number {
  return licenceAllows(licence, 'unlimited_sites') ? Infinity : FREE_SITE_LIMIT;
}
