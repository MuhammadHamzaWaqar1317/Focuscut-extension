import { FEATURES, type Licence } from '../schemas';
import { setLocal } from '../storage';
import type { LicenceService } from './LicenceService';
import { freeLicence, storedOrFreeLicence } from './free';

const MOCK_SUB = 'mock-user';
const ONE_YEAR_S = 365 * 24 * 60 * 60;

/**
 * Local-only stand-in for a real licence backend. Does not touch the network.
 * Pro can be toggled via setMockPlan() from the dev-only switch in options.
 */
export class MockLicenceService implements LicenceService {
  async getLicence(): Promise<Licence> {
    return storedOrFreeLicence();
  }

  async signIn(): Promise<Licence> {
    const current = await this.getLicence();
    return this.save({ ...current, sub: MOCK_SUB });
  }

  async signOut(): Promise<Licence> {
    const current = await this.getLicence();
    return this.save(freeLicence(current.install_id));
  }

  async refresh(): Promise<Licence> {
    return this.getLicence();
  }

  async openUpgrade(): Promise<void> {
    await chrome.tabs.create({ url: chrome.runtime.getURL('/options.html#pro') });
  }

  async openBilling(): Promise<void> {
    await chrome.tabs.create({ url: chrome.runtime.getURL('/options.html#pro') });
  }

  /** Dev-only: flip the mock between free and pro. */
  async setMockPlan(plan: Licence['plan']): Promise<Licence> {
    const current = await this.getLicence();
    if (plan === 'free') return this.save({ ...freeLicence(current.install_id, current.sub) });
    return this.save({
      ...current,
      sub: current.sub || MOCK_SUB,
      plan: 'pro',
      features: [...FEATURES],
      exp: Math.floor(Date.now() / 1000) + ONE_YEAR_S,
    });
  }

  private async save(licence: Licence): Promise<Licence> {
    await setLocal('licence', licence);
    return licence;
  }
}
