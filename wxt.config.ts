import { defineConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';

// See https://wxt.dev/api/config.html
export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-react'],
  // Explicit imports everywhere: easier to read, test and grep.
  imports: false,
  vite: () => ({
    plugins: [tailwindcss()],
  }),
  manifest: {
    name: 'FocusCut',
    description:
      'Block the distracting parts of websites — Shorts, feeds, recommendations — not the whole site.',
    minimum_chrome_version: '116',
    permissions: ['storage', 'declarativeNetRequest', 'alarms', 'activeTab'],
    host_permissions: ['*://*.youtube.com/*', '*://*.instagram.com/*'],
    optional_host_permissions: ['*://*/*'],
    web_accessible_resources: [
      {
        resources: ['blocked.html'],
        matches: ['<all_urls>'],
      },
    ],
    action: { default_title: 'FocusCut' },
  },
});
