import { defineContentScript } from 'wxt/utils/define-content-script';
import { startHider } from '@/lib/hider';

export default defineContentScript({
  // Must equal src/presets/instagram.json "matches" (checked by tests/unit/presets.test.ts).
  matches: ['*://*.instagram.com/*'],
  runAt: 'document_start',
  main() {
    startHider('instagram');
  },
});
