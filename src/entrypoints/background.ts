import { defineBackground } from 'wxt/utils/define-background';
import { ensureInstallId } from '@/lib/installId';
import { licenceService } from '@/lib/licence';

export default defineBackground(() => {
  chrome.runtime.onInstalled.addListener(async () => {
    await ensureInstallId();
    // Materialise a free licence so canUse() always has something to read.
    await licenceService.getLicence().then((l) => chrome.storage.local.set({ licence: l }));
  });
});
