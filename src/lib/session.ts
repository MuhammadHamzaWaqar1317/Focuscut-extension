import { getLocal } from './storage';
import type { Session } from './schemas';

export function isSessionActive(session: Session | null, now = Date.now()): session is Session {
  return session !== null && session.endsAt > now;
}

export async function activeSession(now = Date.now()): Promise<Session | null> {
  const s = await getLocal('session');
  return isSessionActive(s, now) ? s : null;
}
