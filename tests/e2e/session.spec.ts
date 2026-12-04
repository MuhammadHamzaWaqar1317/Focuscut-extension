import { expect, test } from './fixtures';

test('starting a 25 minute session from the popup locks blocks everywhere', async ({
  context,
  extensionId,
  setStorage,
  sw,
}) => {
  await setStorage('local', { blocklist: [{ domain: 'example.com', addedAt: Date.now() }] });
  await setStorage('sync', { settings: { presetToggles: { youtube: { comments: true } } } });

  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  await popup.getByRole('button', { name: '25 min' }).click();
  await expect(popup.getByTestId('session-active')).toContainText(/2[45]:\d\d/);

  const session = await sw.evaluate(
    async () => (await chrome.storage.local.get('session')).session,
  );
  expect(session).toMatchObject({ minutes: 25 });
  const alarm = await sw.evaluate(() => chrome.alarms.get('session-end'));
  expect(alarm?.scheduledTime).toBe((session as { endsAt: number }).endsAt);

  const options = await context.newPage();
  await options.goto(`chrome-extension://${extensionId}/options.html`);
  await expect(options.getByRole('button', { name: 'Remove example.com' })).toBeDisabled();
  await expect(options.locator('#toggle-youtube-comments')).toBeDisabled();
  // Turning additional blocks ON is still allowed.
  await expect(options.locator('#toggle-youtube-homeFeed')).toBeEnabled();
});

test('the background rejects removal during a session even if the UI is bypassed', async ({
  context,
  extensionId,
  setStorage,
}) => {
  const now = Date.now();
  await setStorage('local', {
    blocklist: [{ domain: 'example.com', addedAt: now }],
    session: { startedAt: now, endsAt: now + 60_000, minutes: 1 },
  });
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/options.html`);
  const res = await page.evaluate(() =>
    chrome.runtime.sendMessage({ type: 'removeSite', domain: 'example.com' }),
  );
  expect(res).toEqual({ ok: false, error: expect.stringMatching(/focus session/) });
});

test('web pages cannot message the extension', async ({ context, setStorage }) => {
  await setStorage('local', { blocklist: [{ domain: 'example.com', addedAt: Date.now() }] });
  const page = await context.newPage();
  await page.goto('https://www.youtube.com/');
  // Page scripts have no chrome.runtime access to our extension at all.
  const hasRuntime = await page.evaluate(
    () =>
      typeof (globalThis as { chrome?: { runtime?: { sendMessage?: unknown } } }).chrome?.runtime
        ?.sendMessage,
  );
  expect(hasRuntime).toBe('undefined');
});
