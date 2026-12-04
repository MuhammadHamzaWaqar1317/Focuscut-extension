import { defineContentScript } from 'wxt/utils/define-content-script';
import { startHider } from '@/lib/hider';

export default defineContentScript({
  // Must equal src/presets/youtube.json "matches" (checked by tests/unit/presets.test.ts).
  matches: ['*://*.youtube.com/*'],
  runAt: 'document_start',
  main() {
    startHider('youtube');
  },
});
