import type { Licence } from '../schemas';

/**
 * Boundary between the extension and whatever issues licences.
 * Today: MockLicenceService. Later: a real implementation talking to
 * API_BASE_URL (see README "Swapping the licence service").
 */
export interface LicenceService {
  /** Start sign-in and resolve with the licence for the signed-in user. */
  signIn(): Promise<Licence>;
  /** Forget the account; falls back to a free licence. */
  signOut(): Promise<Licence>;
  /** Re-fetch the licence from the issuer (e.g. after purchase). */
  refresh(): Promise<Licence>;
  /** Current licence from local storage (never hits the network). */
  getLicence(): Promise<Licence>;
  /** Open the upgrade / checkout flow. */
  openUpgrade(): Promise<void>;
  /** Open billing management for an existing subscription. */
  openBilling(): Promise<void>;
}
