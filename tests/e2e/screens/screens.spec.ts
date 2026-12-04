import { test } from '../fixtures';

// Not part of the suite (see playwright.config testIgnore); run with SCREENS=1 to refresh screenshots.
test.skip(!process.env.SCREENS, 'screenshots only on demand');

test('capture UI screenshots', async ({ context, extensionId, setStorage }) => {
  const now = Date.now();
  await setStorage('local', {
    blocklist: [
      { domain: 'youtube.com', addedAt: now },
      { domain: 'reddit.com', addedAt: now },
    ],
    reasons: [
      {
        domain: 'youtube.com',
        reason: 'Lecture for class',
        at: now,
        minutes: 10,
        method: 'sentence',
      },
    ],
  });
  await setStorage('sync', {
    settings: { presetToggles: { youtube: { shortsShelf: true, comments: true } } },
  });
  const out = 'test-results/screens';
  const popup = await context.newPage();
  await popup.setViewportSize({ width: 360, height: 600 });
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  await popup.waitForTimeout(500);
  await popup.screenshot({ path: `${out}/popup.png`, fullPage: true });
  const options = await context.newPage();
  await options.setViewportSize({ width: 900, height: 900 });
  await options.goto(`chrome-extension://${extensionId}/options.html`);
  await options.waitForTimeout(500);
  await options.screenshot({ path: `${out}/options.png`, fullPage: true });
  const blocked = await context.newPage();
  await blocked.setViewportSize({ width: 900, height: 700 });
  await blocked.goto('https://www.youtube.com/watch?v=abc').catch(() => {});
  await blocked.waitForTimeout(500);
  await blocked.screenshot({ path: `${out}/blocked.png` });
  await blocked.getByRole('button', { name: 'Unblock' }).click();
  await blocked.getByRole('radio', { name: 'Type a sentence' }).click();
  await blocked.waitForTimeout(300);
  await blocked.screenshot({ path: `${out}/friction.png`, fullPage: true });
});
