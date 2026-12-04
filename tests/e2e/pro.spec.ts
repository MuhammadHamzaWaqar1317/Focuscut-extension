import { expect, test } from './fixtures';

const sites = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ domain: `site${i}.com`, addedAt: Date.now() }));

const proLicence = (installId: string) => ({
  sub: 'someone',
  product: 'focuscut',
  plan: 'pro',
  features: ['unlimited_sites', 'unlock_insights'],
  exp: Math.floor(Date.now() / 1000) + 3600,
  install_id: installId,
});

test('install creates a random install id and a free licence', async ({ sw }) => {
  // The sw fixture already waited for onInstalled.
  const { installId, licence } = await sw.evaluate(() =>
    chrome.storage.local.get(['installId', 'licence']),
  );
  expect(installId).toMatch(/^[0-9a-f-]{36}$/);
  expect(licence).toMatchObject({ product: 'focuscut', plan: 'free', install_id: installId });
});

test('free plan: 5-site limit and locked insights', async ({
  context,
  extensionId,
  setStorage,
}) => {
  await setStorage('local', {
    blocklist: sites(5),
    reasons: [
      { domain: 'site0.com', reason: 'testing', at: Date.now(), minutes: 5, method: 'timer' },
    ],
  });
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/options.html`);
  await expect(page.getByTestId('site-count')).toHaveText('5 / 5 sites');
  await expect(page.getByLabel('Website to block')).toBeDisabled();
  await expect(page.getByText('Unlimited with Pro')).toBeVisible();
  await expect(
    page.getByTestId('unlock-insights').getByTitle('Available with FocusCut Pro'),
  ).toBeVisible();
  await expect(page.getByTestId('plan')).toHaveText('Free plan');
});

test('pro plan: unlimited sites and insights unlocked', async ({
  context,
  extensionId,
  setStorage,
  sw,
}) => {
  const installId = await sw.evaluate(
    async () => (await chrome.storage.local.get('installId')).installId,
  );
  await setStorage('local', {
    blocklist: sites(6),
    licence: proLicence(installId as string),
    reasons: [
      { domain: 'site0.com', reason: 'testing', at: Date.now(), minutes: 5, method: 'timer' },
    ],
  });
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/options.html`);
  await expect(page.getByTestId('site-count')).toHaveText('6 sites');
  await expect(page.getByLabel('Website to block')).toBeEnabled();
  await expect(page.getByTestId('unlock-insights')).toContainText('site0.com: 1');
  await expect(page.getByTestId('plan')).toHaveText('FocusCut Pro');
  await expect(page.getByRole('button', { name: 'Manage billing' })).toBeVisible();
});

test('Upgrade and Sign in buttons are wired to the (mock) licence service', async ({
  context,
  extensionId,
}) => {
  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  const [upgradeTab] = await Promise.all([
    context.waitForEvent('page'),
    popup.getByRole('button', { name: 'Upgrade to Pro' }).click(),
  ]);
  await expect(upgradeTab).toHaveURL(`chrome-extension://${extensionId}/options.html#pro`);

  await popup.getByRole('button', { name: 'Sign in' }).click();
  await expect(popup.getByRole('button', { name: 'Sign in' })).toBeHidden();
  await expect(upgradeTab.getByText('Signed in as mock-user')).toBeVisible();
});

test('dev-only plan switch is absent from production builds', async ({ context, extensionId }) => {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/options.html`);
  await expect(page.getByTestId('plan')).toBeVisible();
  await expect(page.getByText('mock licence is Pro')).toHaveCount(0);
  const res = await page.evaluate(() =>
    chrome.runtime.sendMessage({ type: 'setMockPlan', plan: 'pro' }),
  );
  expect(res).toMatchObject({ ok: false });
});

test('settings are saved to chrome.storage.sync', async ({ context, extensionId, sw }) => {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/options.html`);
  await page.getByLabel('To unblock a site').selectOption('sentence');
  await page.getByRole('radio', { name: '15 min' }).click();
  await expect
    .poll(() => sw.evaluate(async () => (await chrome.storage.sync.get('settings')).settings))
    .toMatchObject({ frictionMode: 'sentence', defaultUnlockMinutes: 15 });
});
