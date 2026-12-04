import type { Licence, UnlockMinutes } from './schemas';

/** Every state-changing action goes through the service worker, which enforces the rules. */
export type Request =
  | { type: 'addSite'; domain: string }
  | { type: 'removeSite'; domain: string }
  | { type: 'startSession'; minutes: number }
  | { type: 'stopSession' }
  | { type: 'setToggle'; presetId: string; toggleId: string; enabled: boolean }
  | {
      type: 'unlock';
      domain: string;
      minutes: UnlockMinutes;
      reason: string;
      method: 'timer' | 'sentence';
      /** Epoch ms when the friction challenge started; enforced server-side for "timer". */
      challengeStartedAt: number;
    }
  | { type: 'relock'; domain: string }
  | { type: 'licence'; action: 'signIn' | 'signOut' | 'refresh' | 'openUpgrade' | 'openBilling' }
  | { type: 'setMockPlan'; plan: Licence['plan'] }
  | { type: 'refreshPresets' };

export type Response<T = unknown> = { ok: true; data: T } | { ok: false; error: string };

export class UserError extends Error {}

export async function send<T = unknown>(req: Request): Promise<T> {
  const res = (await chrome.runtime.sendMessage(req)) as Response<T> | undefined;
  if (!res) throw new Error('No response from FocusCut background');
  if (!res.ok) throw new UserError(res.error);
  return res.data;
}
