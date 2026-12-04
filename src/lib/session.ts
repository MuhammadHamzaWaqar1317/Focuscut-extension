import { UserError } from './messages';
import { getLocal, setLocal } from './storage';
import type { Session } from './schemas';

export const SESSION_END_ALARM = 'session-end';
export const SESSION_TICK_ALARM = 'session-tick';
export const SESSION_PRESETS = [25, 50] as const;
export const MAX_SESSION_MINUTES = 240;

export function isSessionActive(session: Session | null, now = Date.now()): session is Session {
  return session !== null && session.endsAt > now;
}

export async function activeSession(now = Date.now()): Promise<Session | null> {
  const s = await getLocal('session');
  return isSessionActive(s, now) ? s : null;
}

/**
 * Start a focus session. While it runs, blocks can't be removed, preset toggles can't be
 * switched off and nothing can be unlocked. There is deliberately no "stop" action.
 * All state lives in storage + alarms, so it survives the service worker being stopped.
 */
export async function startSession(minutes: number, now = Date.now()): Promise<Session> {
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > MAX_SESSION_MINUTES) {
    throw new UserError(`Pick between 1 and ${MAX_SESSION_MINUTES} minutes.`);
  }
  if (await activeSession(now)) throw new UserError('A focus session is already running.');
  const session: Session = { startedAt: now, endsAt: now + minutes * 60_000, minutes };
  await setLocal('session', session);
  // Starting a session re-locks anything that was temporarily unlocked.
  await setLocal('unlocks', {});
  await scheduleSessionAlarms(session);
  await updateBadge(now);
  return session;
}

async function scheduleSessionAlarms(session: Session) {
  await chrome.alarms.create(SESSION_END_ALARM, { when: session.endsAt });
  await chrome.alarms.create(SESSION_TICK_ALARM, { periodInMinutes: 1 });
}

/** Called on alarms and on startup: clear an expired session or re-arm a running one. */
export async function reconcileSession(now = Date.now()): Promise<void> {
  const session = await getLocal('session');
  if (isSessionActive(session, now)) {
    if (!(await chrome.alarms.get(SESSION_END_ALARM))) await scheduleSessionAlarms(session);
  } else {
    if (session) await setLocal('session', null);
    await chrome.alarms.clear(SESSION_END_ALARM);
    await chrome.alarms.clear(SESSION_TICK_ALARM);
  }
  await updateBadge(now);
}

/** Minutes left on the toolbar icon while a session runs. */
async function updateBadge(now: number) {
  const action = (globalThis as { chrome?: typeof chrome }).chrome?.action;
  if (!action) return;
  const session = await activeSession(now);
  const text = session ? `${Math.ceil((session.endsAt - now) / 60_000)}m` : '';
  await action.setBadgeText({ text });
  if (session) await action.setBadgeBackgroundColor({ color: '#2f7d73' });
}
