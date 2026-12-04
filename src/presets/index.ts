import type { Preset } from './schema';

/** Presets currently in effect (bundled, or a newer validated remote copy). */
export async function getActivePresets(): Promise<Preset[]> {
  return [];
}
