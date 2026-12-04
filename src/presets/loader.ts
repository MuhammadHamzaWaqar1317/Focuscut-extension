import { PresetBundleSchema, PresetSchema, type Preset } from './schema';
import { BUNDLED_PRESETS, mergePresets } from './index';
import { setLocal } from '@/lib/storage';
import { PRESETS_URL } from '@/lib/env';

export const PRESETS_ALARM = 'presets-refresh';
export const PRESETS_REFRESH_MINUTES = 24 * 60;

/**
 * Parse a remote presets document: either { presets: [...] } or a bare array. Invalid
 * entries are dropped individually so one bad preset can't take the others down.
 */
export function parseRemotePresets(json: unknown): Preset[] {
  const bundle = PresetBundleSchema.safeParse(json);
  if (bundle.success) return bundle.data.presets;
  const list = Array.isArray(json) ? json : (json as { presets?: unknown })?.presets;
  if (!Array.isArray(list)) return [];
  return list.flatMap((p) => {
    const r = PresetSchema.safeParse(p);
    return r.success ? [r.data] : [];
  });
}

/**
 * Fetch updated preset DATA from PRESETS_URL. Never executes anything from the response.
 * Any failure leaves the previous cache (or the bundled copy) in place.
 */
export async function refreshPresets(
  url = PRESETS_URL,
  fetchImpl: typeof fetch = fetch,
): Promise<{ updated: string[] } | { skipped: string }> {
  if (!url) return { skipped: 'PRESETS_URL not configured' };
  try {
    const res = await fetchImpl(url, { cache: 'no-cache', credentials: 'omit' });
    if (!res.ok) return { skipped: `HTTP ${res.status}` };
    const remote = parseRemotePresets(await res.json());
    const merged = mergePresets(BUNDLED_PRESETS, remote);
    const updated = merged.filter((p, i) => p !== BUNDLED_PRESETS[i]).map((p) => p.id);
    await setLocal('presetsCache', { fetchedAt: Date.now(), presets: remote });
    return { updated };
  } catch (err) {
    return { skipped: err instanceof Error ? err.message : String(err) };
  }
}
