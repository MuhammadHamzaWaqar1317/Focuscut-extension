import { describe, expect, it } from 'vitest';
import {
  reconcileSession,
  SESSION_END_ALARM,
  SESSION_TICK_ALARM,
  startSession,
} from '@/lib/session';
import { getLocal, setLocal } from '@/lib/storage';
import { chromeMock } from './chromeMock';

const T0 = 1_700_000_000_000;

describe('focus sessions', () => {
  it('starts a session, persists it and arms alarms', async () => {
    const s = await startSession(25, T0);
    expect(s).toEqual({ startedAt: T0, endsAt: T0 + 25 * 60_000, minutes: 25 });
    expect(await getLocal('session')).toEqual(s);
    expect(chromeMock()._test.alarms.get(SESSION_END_ALARM)?.scheduledTime).toBe(s.endsAt);
    expect(chromeMock()._test.alarms.has(SESSION_TICK_ALARM)).toBe(true);
  });

  it('validates minutes', async () => {
    await expect(startSession(0, T0)).rejects.toThrow(/between 1 and 240/);
    await expect(startSession(241, T0)).rejects.toThrow();
    await expect(startSession(2.5, T0)).rejects.toThrow();
  });

  it('cannot start a second session while one runs', async () => {
    await startSession(50, T0);
    await expect(startSession(25, T0 + 1000)).rejects.toThrow(/already running/);
  });

  it('re-locks active unlocks when a session starts', async () => {
    await setLocal('unlocks', { 'reddit.com': T0 + 600_000 });
    await startSession(25, T0);
    expect(await getLocal('unlocks')).toEqual({});
  });

  it('ends via alarm even after a service worker restart (state from storage only)', async () => {
    await startSession(25, T0);
    // Simulate the worker waking up later with no in-memory state.
    await reconcileSession(T0 + 10 * 60_000);
    expect(await getLocal('session')).not.toBeNull();
    await reconcileSession(T0 + 25 * 60_000);
    expect(await getLocal('session')).toBeNull();
    expect(chromeMock()._test.alarms.size).toBe(0);
  });

  it('re-arms a missing end alarm for a running session', async () => {
    await startSession(25, T0);
    chromeMock()._test.alarms.clear();
    await reconcileSession(T0 + 60_000);
    expect(chromeMock()._test.alarms.get(SESSION_END_ALARM)?.scheduledTime).toBe(T0 + 25 * 60_000);
  });

  it('a new session can start once the previous one ended', async () => {
    await startSession(25, T0);
    await expect(startSession(25, T0 + 26 * 60_000)).resolves.toBeTruthy();
  });
});
