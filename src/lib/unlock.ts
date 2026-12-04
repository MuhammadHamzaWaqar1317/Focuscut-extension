import { randomSentence, sentenceMatches } from './friction';
import { UserError } from './messages';
import { activeSession } from './session';
import { getLocal, getSettings, setLocal, updateLocal } from './storage';
import { UnlockMinutesSchema, type UnlockReason } from './schemas';

export const FRICTION_WAIT_MS = 30_000;
export const MIN_REASON_LENGTH = 5;
export const MAX_REASONS = 500;
export const RELOCK_ALARM_PREFIX = 'relock:';

export interface Challenge {
  domain: string;
  sentence: string;
  startedAt: number;
}

async function assertUnlockable(domain: string, now: number) {
  if (await activeSession(now)) {
    throw new UserError('Nothing can be unblocked during a focus session.');
  }
  const list = await getLocal('blocklist');
  if (!list.some((s) => s.domain === domain)) throw new UserError(`${domain} isn’t blocked.`);
}

/**
 * Step 1: the service worker issues the challenge and remembers when it started, so the
 * 30 s wait and the sentence are checked here rather than trusted from the page.
 */
export async function beginUnlock(domain: string, now = Date.now()): Promise<Challenge> {
  await assertUnlockable(domain, now);
  const challenge: Challenge = { domain, sentence: randomSentence(), startedAt: now };
  await setLocal('challenge', challenge);
  return challenge;
}

export interface UnlockInput {
  domain: string;
  minutes: number;
  reason: string;
  method: 'timer' | 'sentence';
  typed?: string;
}

/** Step 2: verify the challenge, store the reason and allow the site for 5/10/15 minutes. */
export async function unlockSite(input: UnlockInput, now = Date.now()): Promise<number> {
  const { domain, method } = input;
  await assertUnlockable(domain, now);

  const minutes = UnlockMinutesSchema.safeParse(input.minutes);
  if (!minutes.success) throw new UserError('Unlock for 5, 10 or 15 minutes.');
  const reason = input.reason.trim();
  if (reason.length < MIN_REASON_LENGTH) {
    throw new UserError('Add a short reason (a few words) before unblocking.');
  }

  const { frictionMode } = await getSettings();
  if (frictionMode !== 'either' && frictionMode !== method) {
    throw new UserError('That unlock method is turned off in settings.');
  }

  const challenge = await getLocal('challenge');
  if (!challenge || challenge.domain !== domain) {
    throw new UserError('Start the unblock again.');
  }
  if (method === 'timer' && now - challenge.startedAt < FRICTION_WAIT_MS) {
    throw new UserError('Please wait the full 30 seconds.');
  }
  if (method === 'sentence' && !sentenceMatches(challenge.sentence, input.typed ?? '')) {
    throw new UserError('The sentence doesn’t match yet.');
  }

  const until = now + minutes.data * 60_000;
  const entry: UnlockReason = { domain, reason, at: now, minutes: minutes.data, method };
  await setLocal('challenge', null);
  await updateLocal('reasons', (r) => [...r, entry].slice(-MAX_REASONS));
  await updateLocal('unlocks', (u) => ({ ...u, [domain]: until }));
  await chrome.alarms.create(RELOCK_ALARM_PREFIX + domain, { when: until });
  return until;
}

/** Re-block early, on the user's request. */
export async function relockSite(domain: string): Promise<void> {
  await updateLocal('unlocks', (u) => {
    const { [domain]: _gone, ...rest } = u;
    return rest;
  });
  await chrome.alarms.clear(RELOCK_ALARM_PREFIX + domain);
}

/**
 * Drop expired unlocks (the storage change triggers syncRules, which re-adds the DNR rule)
 * and re-arm alarms for unlocks still running. Safe to call any time.
 */
export async function reconcileUnlocks(now = Date.now()): Promise<string[]> {
  const unlocks = await getLocal('unlocks');
  const active = Object.fromEntries(Object.entries(unlocks).filter(([, until]) => until > now));
  const expired = Object.keys(unlocks).filter((d) => !(d in active));
  if (expired.length > 0) await setLocal('unlocks', active);
  for (const [domain, until] of Object.entries(active)) {
    if (!(await chrome.alarms.get(RELOCK_ALARM_PREFIX + domain))) {
      await chrome.alarms.create(RELOCK_ALARM_PREFIX + domain, { when: until });
    }
  }
  return expired;
}
