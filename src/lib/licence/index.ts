import { MockLicenceService } from './MockLicenceService';
import type { LicenceService } from './LicenceService';

export type { LicenceService } from './LicenceService';
export { MockLicenceService } from './MockLicenceService';

/**
 * The one place that decides which implementation the extension uses.
 * Swap MockLicenceService for a real implementation here.
 */
export const licenceService: LicenceService = new MockLicenceService();

/** Present only while the mock is in use; the options page hides its dev toggle otherwise. */
export const mockLicenceService =
  licenceService instanceof MockLicenceService ? licenceService : null;
