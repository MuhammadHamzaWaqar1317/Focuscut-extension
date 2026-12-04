import { expect, test } from './fixtures';

test('blocked site with host access redirects to the calm blocked page', async ({
  context,
  setStorage,
  extensionId,
}) => {
  // youtube.com is a manifest host permission, so it redirects without a prompt.
  await setStorage('local', { blocklist: [{ domain: 'youtube.com', addedAt: Date.now() }] });
  const page = await context.newPage();
  await page.goto('https://www.youtube.com/feed/trending?x=1&y=2').catch(() => {});
  await expect(page).toHaveURL(
    `chrome-extension://${extensionId}/blocked.html#https://www.youtube.com/feed/trending?x=1&y=2`,
  );
  await expect(page.getByTestId('blocked-domain')).toHaveText('youtube.com');
  await expect(page.getByRole('button', { name: 'Unblock' })).toBeEnabled();
});

test('blocking a site moves its already-open tabs to the blocked page', async ({
  context,
  extensionId,
}) => {
  const tab = await context.newPage();
  await tab.goto('https://www.youtube.com/watch?v=abc');
  await expect(tab.getByTestId('title')).toBeVisible();

  const options = await context.newPage();
  await options.goto(`chrome-extension://${extensionId}/options.html`);
  // youtube.com is a manifest host permission, so no permission prompt appears.
  await options.getByLabel('Website to block').fill('youtube.com');
  await options.getByRole('button', { name: 'Block', exact: true }).click();

  await expect(tab).toHaveURL(
    `chrome-extension://${extensionId}/blocked.html#https://www.youtube.com/watch?v=abc`,
  );
});

test('blocked site without host access is hard-blocked', async ({ context, setStorage }) => {
  await setStorage('local', { blocklist: [{ domain: 'example.com', addedAt: Date.now() }] });
  const page = await context.newPage();
  const err = await page.goto('https://example.com/').then(
    () => null,
    (e: Error) => e.message,
  );
  expect(err).toContain('ERR_BLOCKED_BY_CLIENT');
});

test('other sites are untouched', async ({ context, setStorage }) => {
  await setStorage('local', { blocklist: [{ domain: 'example.com', addedAt: Date.now() }] });
  const page = await context.newPage();
  await page.goto('https://example.org/');
  await expect(page.locator('h1')).toHaveText('Example');
});

test('during a focus session the blocked page shows time left and locks Unblock', async ({
  context,
  setStorage,
}) => {
  const now = Date.now();
  await setStorage('local', {
    blocklist: [{ domain: 'youtube.com', addedAt: now }],
    session: { startedAt: now, endsAt: now + 25 * 60_000, minutes: 25 },
  });
  const page = await context.newPage();
  await page.goto('https://www.youtube.com/').catch(() => {});
  await expect(page.getByTestId('session-remaining')).toContainText(/2[45]:\d\d/);
  await expect(page.getByRole('button', { name: /Locked until the session ends/ })).toBeDisabled();
});
