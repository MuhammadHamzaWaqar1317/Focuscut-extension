import { PresetSchema, type Preset } from './schema';
import youtube from './youtube.json';
import instagram from './instagram.json';
import { getLocal } from '@/lib/storage';

/** Presets shipped inside the extension. Validated at load so a bad edit fails tests/build. */
export const BUNDLED_PRESETS: readonly Preset[] = [youtube, instagram].map((p) =>
  PresetSchema.parse(p),
);

/**
 * Accept a remote preset only if it updates a bundled one to a newer version, and pin its
 * matches/domains to the bundled values: remote data may change selectors and URL rules but
 * can never widen where FocusCut runs.
 */
export function mergePresets(bundled: readonly Preset[], remote: readonly Preset[]): Preset[] {
  return bundled.map((b) => {
    const r = remote.find((p) => p.id === b.id);
    if (!r || r.version <= b.version) return b;
    return { ...r, matches: b.matches, domains: b.domains };
  });
}

/** Presets currently in effect: bundled, overridden by a newer validated remote copy if cached. */
export async function getActivePresets(): Promise<Preset[]> {
  const cache = await getLocal('presetsCache');
  return mergePresets(BUNDLED_PRESETS, cache?.presets ?? []);
}

export async function getPreset(id: string): Promise<Preset | undefined> {
  return (await getActivePresets()).find((p) => p.id === id);
}
