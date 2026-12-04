import { z } from 'zod';
import {
  BlockedSiteSchema,
  DEFAULT_SETTINGS,
  LicenceSchema,
  SessionSchema,
  SettingsSchema,
  UnlockReasonSchema,
  UnlocksSchema,
} from './schemas';
import { PresetsCacheSchema } from '@/presets/schema';

/**
 * Typed access to chrome.storage. Every value is validated on read; anything
 * corrupt or missing falls back to the default, so callers never see junk.
 *
 * local: rules, sessions, unlocks, reasons, licence, install id, preset cache.
 * sync:  small settings only (quota is ~100 KB).
 */
const localSchemas = {
  blocklist: { schema: z.array(BlockedSiteSchema), fallback: () => [] },
  session: { schema: SessionSchema.nullable(), fallback: () => null },
  unlocks: { schema: UnlocksSchema, fallback: () => ({}) },
  reasons: { schema: z.array(UnlockReasonSchema), fallback: () => [] },
  licence: { schema: LicenceSchema.nullable(), fallback: () => null },
  installId: { schema: z.string().nullable(), fallback: () => null },
  presetsCache: { schema: PresetsCacheSchema.nullable(), fallback: () => null },
  challenge: {
    schema: z
      .object({ domain: z.string(), sentence: z.string(), startedAt: z.number() })
      .nullable(),
    fallback: () => null,
  },
} as const;

type LocalSchemas = typeof localSchemas;
export type LocalKey = keyof LocalSchemas;
export type LocalValue<K extends LocalKey> = z.infer<LocalSchemas[K]['schema']>;

export async function getLocal<K extends LocalKey>(key: K): Promise<LocalValue<K>> {
  const raw = (await chrome.storage.local.get(key))[key];
  const def = localSchemas[key];
  if (raw === undefined) return def.fallback() as LocalValue<K>;
  const parsed = def.schema.safeParse(raw);
  return (parsed.success ? parsed.data : def.fallback()) as LocalValue<K>;
}

export async function setLocal<K extends LocalKey>(key: K, value: LocalValue<K>): Promise<void> {
  await chrome.storage.local.set({ [key]: value });
}

/** Read-modify-write helper. Not transactional, but all writers live in the service worker. */
export async function updateLocal<K extends LocalKey>(
  key: K,
  fn: (current: LocalValue<K>) => LocalValue<K>,
): Promise<LocalValue<K>> {
  const next = fn(await getLocal(key));
  await setLocal(key, next);
  return next;
}

export const SETTINGS_KEY = 'settings';

export async function getSettings(): Promise<typeof DEFAULT_SETTINGS> {
  const raw = (await chrome.storage.sync.get(SETTINGS_KEY))[SETTINGS_KEY];
  const parsed = SettingsSchema.partial().safeParse(raw ?? {});
  return { ...DEFAULT_SETTINGS, ...(parsed.success ? parsed.data : {}) };
}

export async function updateSettings(patch: Partial<typeof DEFAULT_SETTINGS>) {
  const next = SettingsSchema.parse({ ...(await getSettings()), ...patch });
  await chrome.storage.sync.set({ [SETTINGS_KEY]: next });
  return next;
}
