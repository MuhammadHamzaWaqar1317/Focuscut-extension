import { describe, expect, it } from 'vitest';
import { MockLicenceService } from '@/lib/licence';
import { canUse, licenceAllows, siteLimit, FREE_SITE_LIMIT } from '@/lib/features';
import { ensureInstallId } from '@/lib/installId';
import { getLocal, setLocal } from '@/lib/storage';
import { LicenceSchema } from '@/lib/schemas';
import { chromeMock } from './chromeMock';

describe('install id', () => {
  it('is generated once and then stable', async () => {
    const a = await ensureInstallId();
    const b = await ensureInstallId();
    expect(a).toMatch(/^[0-9a-f-]{36}$/);
    expect(b).toBe(a);
  });
});

describe('MockLicenceService', () => {
  it('defaults to a valid free licence', async () => {
    const l = await new MockLicenceService().getLicence();
    expect(LicenceSchema.parse(l)).toEqual(l);
    expect(l.plan).toBe('free');
    expect(l.product).toBe('focuscut');
    expect(l.install_id).toBe(await getLocal('installId'));
    expect(await canUse('unlimited_sites')).toBe(false);
  });

  it('toggles between free and pro', async () => {
    const svc = new MockLicenceService();
    await svc.setMockPlan('pro');
    expect(await canUse('unlimited_sites')).toBe(true);
    expect(await canUse('unlock_insights')).toBe(true);
    await svc.setMockPlan('free');
    expect(await canUse('unlimited_sites')).toBe(false);
  });

  it('sign in/out sets and clears sub, sign out drops pro', async () => {
    const svc = new MockLicenceService();
    expect((await svc.signIn()).sub).toBe('mock-user');
    await svc.setMockPlan('pro');
    const out = await svc.signOut();
    expect(out.sub).toBe('');
    expect(out.plan).toBe('free');
  });

  it('openUpgrade opens the options page locally (no network)', async () => {
    await new MockLicenceService().openUpgrade();
    expect(chromeMock()._test.tabsCreated[0]).toContain('options.html#pro');
  });
});

describe('features', () => {
  const pro = {
    sub: 'x',
    product: 'focuscut' as const,
    plan: 'pro' as const,
    features: ['unlimited_sites'],
    exp: 0,
    install_id: 'i',
  };

  it('requires plan pro AND the feature flag', () => {
    expect(licenceAllows(pro, 'unlimited_sites')).toBe(true);
    expect(licenceAllows(pro, 'unlock_insights')).toBe(false);
    expect(licenceAllows({ ...pro, plan: 'free' }, 'unlimited_sites')).toBe(false);
    expect(licenceAllows(null, 'unlimited_sites')).toBe(false);
  });

  it('treats expired licences as free', () => {
    expect(licenceAllows({ ...pro, exp: 1000 }, 'unlimited_sites', 2_000_000)).toBe(false);
  });

  it('site limit is 5 on free, unlimited on pro', () => {
    expect(siteLimit(null)).toBe(FREE_SITE_LIMIT);
    expect(siteLimit(pro)).toBe(Infinity);
  });

  it('ignores corrupt stored licences', async () => {
    await chrome.storage.local.set({ licence: { plan: 'pro' } });
    expect(await getLocal('licence')).toBeNull();
    expect(await canUse('unlimited_sites')).toBe(false);
    await setLocal('licence', pro);
    expect(await canUse('unlimited_sites')).toBe(true);
  });
});
