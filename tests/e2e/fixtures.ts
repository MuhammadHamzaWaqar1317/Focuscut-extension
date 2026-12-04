import { test as base, chromium, type BrowserContext, type Worker } from '@playwright/test';
import path from 'node:path';
import fs from 'node:fs';

const EXTENSION_PATH = path.resolve('.output/chrome-mv3');
const FIXTURES = path.resolve('tests/e2e/pages');

/**
 * Serve local fixture HTML for preset sites so tests are offline and deterministic.
 * The URL still matches the real domain, so content scripts and DNR rules apply.
 */
export async function routeFixtures(context: BrowserContext) {
  const serve = (file: string) => ({
    status: 200,
    contentType: 'text/html',
    body: fs.readFileSync(path.join(FIXTURES, file), 'utf8'),
  });
  await context.route(/^https:\/\/www\.youtube\.com\//, (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === '/watch') return route.fulfill(serve('youtube-watch.html'));
    if (url.pathname.startsWith('/shorts/')) return route.fulfill(serve('youtube-shorts.html'));
    return route.fulfill(serve('youtube-home.html'));
  });
  await context.route(/^https:\/\/www\.instagram\.com\//, (route) =>
    route.fulfill(serve('instagram-home.html')),
  );
  await context.route(/^https?:\/\/(www\.)?example\.(com|org)\//, (route) =>
    route.fulfill({ status: 200, contentType: 'text/html', body: '<h1>Example</h1>' }),
  );
}

type Fixtures = {
  context: BrowserContext;
  sw: Worker;
  extensionId: string;
  /** Write to chrome.storage.local/sync from the service worker and wait for rules to sync. */
  setStorage: (area: 'local' | 'sync', items: Record<string, unknown>) => Promise<void>;
};

export const test = base.extend<Fixtures>({
  // eslint-disable-next-line no-empty-pattern
  context: async ({}, use) => {
    if (!fs.existsSync(path.join(EXTENSION_PATH, 'manifest.json'))) {
      throw new Error('Build the extension first: npm run build');
    }
    const context = await chromium.launchPersistentContext('', {
      channel: 'chromium',
      headless: !process.env.HEADED,
      args: [`--disable-extensions-except=${EXTENSION_PATH}`, `--load-extension=${EXTENSION_PATH}`],
    });
    await routeFixtures(context);
    await use(context);
    await context.close();
  },
  sw: async ({ context }, use) => {
    let [sw] = context.serviceWorkers();
    sw ??= await context.waitForEvent('serviceworker');
    // Wait for onInstalled to finish so tests don't race the default free licence write.
    await sw.evaluate(async () => {
      for (let i = 0; i < 50; i++) {
        const v = await chrome.storage.local.get(['installId', 'licence']);
        if (v.installId && v.licence) return;
        await new Promise((r) => setTimeout(r, 100));
      }
      throw new Error('onInstalled did not complete');
    });
    await use(sw);
  },
  extensionId: async ({ sw }, use) => {
    await use(new URL(sw.url()).host);
  },
  setStorage: async ({ sw }, use) => {
    await use(async (area, items) => {
      await sw.evaluate(
        async ([a, i]) => {
          await chrome.storage[a as 'local' | 'sync'].set(i as Record<string, unknown>);
          // Give the onChanged -> syncRules chain a moment, then wait for DNR to settle.
          await new Promise((r) => setTimeout(r, 150));
          await chrome.declarativeNetRequest.getDynamicRules();
        },
        [area, items] as const,
      );
    });
  },
});

export const expect = test.expect;
