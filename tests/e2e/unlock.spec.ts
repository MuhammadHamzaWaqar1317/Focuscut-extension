import { expect, test } from './fixtures';

test('friction unlock: sentence + reason opens the site, then it re-blocks', async ({
  context,
  setStorage,
  sw,
  extensionId,
}) => {
  await setStorage('local', { blocklist: [{ domain: 'youtube.com', addedAt: Date.now() }] });
  const page = await context.newPage();
  await page.goto('https://www.youtube.com/watch?v=abc').catch(() => {});
  await expect(page).toHaveURL(new RegExp(`^chrome-extension://${extensionId}/blocked.html#`));

  await page.getByRole('button', { name: 'Unblock' }).click();
  await page.getByRole('radio', { name: 'Type a sentence' }).click();
  const sentence = (await page.getByTestId('friction-sentence').textContent()) ?? '';
  expect(sentence.split(' ').length).toBeGreaterThanOrEqual(8);

  const submit = page.getByRole('button', { name: /Unblock for/ });
  await expect(submit).toBeDisabled();
  await page.getByLabel('Type this sentence').pressSequentially(sentence);
  await page.getByLabel(/Why do you need youtube.com/).fill('Lecture video for class');
  await page.getByRole('radio', { name: '5 min', exact: true }).click();
  await submit.click();

  await expect(page).toHaveURL('https://www.youtube.com/watch?v=abc');
  await expect(page.getByTestId('title')).toBeVisible();

  const stored = await sw.evaluate(async () => chrome.storage.local.get(['reasons', 'unlocks']));
  expect(stored.reasons).toEqual([
    expect.objectContaining({
      domain: 'youtube.com',
      reason: 'Lecture video for class',
      minutes: 5,
      method: 'sentence',
    }),
  ]);
  const until = (stored.unlocks as Record<string, number>)['youtube.com'] ?? 0;
  expect(until - Date.now()).toBeGreaterThan(4 * 60_000);
  const alarm = await sw.evaluate(() => chrome.alarms.get('relock:youtube.com'));
  expect(alarm?.scheduledTime).toBe(until);

  // Expire the unlock the same way the relock alarm does.
  await setStorage('local', { unlocks: { 'youtube.com': Date.now() - 1 } });
  await page.goto('https://www.youtube.com/watch?v=def').catch(() => {});
  await expect(page).toHaveURL(new RegExp(`^chrome-extension://${extensionId}/blocked.html#`));
});

test('an open tab is moved to the blocked page when its unblock expires, without a reload', async ({
  context,
  setStorage,
  sw,
  extensionId,
}) => {
  const until = Date.now() + 3_000;
  await setStorage('local', {
    blocklist: [{ domain: 'youtube.com', addedAt: Date.now() }],
    unlocks: { 'youtube.com': until },
  });
  // The same alarm unlockSite() schedules (unpacked extensions may use short alarm delays).
  await sw.evaluate((when) => chrome.alarms.create('relock:youtube.com', { when }), until);

  const page = await context.newPage();
  await page.goto('https://www.youtube.com/watch?v=abc');
  await expect(page.getByTestId('title')).toBeVisible();

  // No navigation or reload from the user: the relock alarm handles it.
  await expect(page).toHaveURL(
    `chrome-extension://${extensionId}/blocked.html#https://www.youtube.com/watch?v=abc`,
    { timeout: 15_000 },
  );
  await expect(page.getByTestId('blocked-domain')).toHaveText('youtube.com');
});

test('"Block now" in options re-blocks an open unblocked tab', async ({
  context,
  setStorage,
  extensionId,
}) => {
  await setStorage('local', {
    blocklist: [{ domain: 'youtube.com', addedAt: Date.now() }],
    unlocks: { 'youtube.com': Date.now() + 10 * 60_000 },
  });
  const page = await context.newPage();
  await page.goto('https://www.youtube.com/watch?v=abc');
  await expect(page.getByTestId('title')).toBeVisible();

  const options = await context.newPage();
  await options.goto(`chrome-extension://${extensionId}/options.html`);
  await options.getByRole('button', { name: 'Block now' }).click();
  await expect(page).toHaveURL(new RegExp(`^chrome-extension://${extensionId}/blocked.html#`));
});

test('timer method counts down and keeps the submit locked', async ({ context, setStorage }) => {
  await setStorage('local', { blocklist: [{ domain: 'youtube.com', addedAt: Date.now() }] });
  const page = await context.newPage();
  await page.goto('https://www.youtube.com/').catch(() => {});
  await page.getByRole('button', { name: 'Unblock' }).click();
  await expect(page.getByTestId('friction-timer')).toContainText(/^(30|29|28)/);
  // Reason and duration stay disabled until the wait is over.
  await expect(page.getByLabel(/Why do you need/)).toBeDisabled();
  await expect(page.getByRole('button', { name: /Unblock for/ })).toBeDisabled();
});

test('pasting the sentence is blocked', async ({ context, setStorage }) => {
  await setStorage('local', { blocklist: [{ domain: 'youtube.com', addedAt: Date.now() }] });
  await setStorage('sync', { settings: { frictionMode: 'sentence' } });
  const page = await context.newPage();
  await page.goto('https://www.youtube.com/').catch(() => {});
  await page.getByRole('button', { name: 'Unblock' }).click();
  const sentence = (await page.getByTestId('friction-sentence').textContent()) ?? '';
  const input = page.getByLabel('Type this sentence');
  await input.evaluate((el, text) => {
    const dt = new DataTransfer();
    dt.setData('text/plain', text);
    el.dispatchEvent(
      new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  }, sentence);
  await expect(input).toHaveValue('');
});
