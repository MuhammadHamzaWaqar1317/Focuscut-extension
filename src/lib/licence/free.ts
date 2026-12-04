import { getLocal } from '../storage';
import type { Licence } from '../schemas';
import { ensureInstallId } from '../installId';

export function freeLicence(installId: string, sub = ''): Licence {
  return { sub, product: 'focuscut', plan: 'free', features: [], exp: 0, install_id: installId };
}

/** Stored licence, or a fresh free one if nothing valid is stored. */
export async function storedOrFreeLicence(): Promise<Licence> {
  return (await getLocal('licence')) ?? freeLicence(await ensureInstallId());
}
