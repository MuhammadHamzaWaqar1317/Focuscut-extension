import { getLocal, setLocal } from './storage';

/** Random, anonymous id generated once per install. Never derived from user data. */
export async function ensureInstallId(): Promise<string> {
  const existing = await getLocal('installId');
  if (existing) return existing;
  const id = crypto.randomUUID();
  await setLocal('installId', id);
  return id;
}
