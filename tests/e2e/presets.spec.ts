import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

type Toggles = Record<string, Record<string, boolean>>;

const settings = (presetToggles: Toggles) => ({ settings: { presetToggles } });

async function open(page: Page, url: string) {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  // The content script injects its <style> once storage has been read.
  await page.waitForTimeout(300);
}

test.describe('YouTube preset', () => {
  test('nothing is hidden by default', async ({ context }) => {
    const page = await context.newPage();
    await open(page, 'https://www.youtube.com/');
    for (const id of ['guide-shorts', 'shorts-section', 'home-grid', 'reel-shelf']) {
      await expect(page.getByTestId(id)).toBeVisible();
    }
  });

  test('Shorts shelf toggle hides shelves and grid shorts only', async ({
    context,
    setStorage,
  }) => {
    await setStorage('sync', settings({ youtube: { shortsShelf: true } }));
    const page = await context.newPage();
    await open(page, 'https://www.youtube.com/');
    await expect(page.getByTestId('shorts-section')).toBeHidden();
    await expect(page.getByTestId('short-item')).toBeHidden();
    await expect(page.getByTestId('reel-shelf')).toBeHidden();
    await expect(page.getByTestId('video-item')).toBeVisible();
    await expect(page.getByTestId('guide-shorts')).toBeVisible();
  });

  test('Shorts sidebar toggle hides only the nav entries', async ({ context, setStorage }) => {
    await setStorage('sync', settings({ youtube: { shortsSidebar: true } }));
    const page = await context.newPage();
    await open(page, 'https://www.youtube.com/');
    await expect(page.getByTestId('guide-shorts')).toBeHidden();
    await expect(page.getByTestId('mini-guide-shorts')).toBeHidden();
    await expect(page.getByTestId('guide-home')).toBeVisible();
    await expect(page.getByTestId('shorts-section')).toBeVisible();
  });

  test('Home feed toggle hides the feed but keeps search', async ({ context, setStorage }) => {
    await setStorage('sync', settings({ youtube: { homeFeed: true } }));
    const page = await context.newPage();
    await open(page, 'https://www.youtube.com/');
    await expect(page.getByTestId('home-grid')).toBeHidden();
    await expect(page.getByTestId('chips')).toBeHidden();
    await expect(page.getByTestId('search')).toBeVisible();
  });

  test('watch page toggles: recommendations, end screen, comments', async ({
    context,
    setStorage,
  }) => {
    await setStorage(
      'sync',
      settings({ youtube: { recommendations: true, endScreen: true, comments: true } }),
    );
    const page = await context.newPage();
    await open(page, 'https://www.youtube.com/watch?v=abc');
    await expect(page.getByTestId('related')).toBeHidden();
    await expect(page.getByTestId('endscreen')).toBeHidden();
    await expect(page.getByTestId('end-card')).toBeHidden();
    await expect(page.getByTestId('comments')).toBeHidden();
    await expect(page.getByTestId('player')).toBeVisible();
    await expect(page.getByTestId('title')).toBeVisible();
  });

  test('each watch toggle is independent', async ({ context, setStorage }) => {
    await setStorage('sync', settings({ youtube: { comments: true } }));
    const page = await context.newPage();
    await open(page, 'https://www.youtube.com/watch?v=abc');
    await expect(page.getByTestId('comments')).toBeHidden();
    await expect(page.getByTestId('related')).toBeVisible();
    await expect(page.getByTestId('endscreen')).toBeVisible();
  });

  test('elements added after load are hidden too', async ({ context, setStorage }) => {
    await setStorage('sync', settings({ youtube: { comments: true } }));
    const page = await context.newPage();
    await open(page, 'https://www.youtube.com/watch?v=abc');
    await page.evaluate(() => {
      const el = document.createElement('ytd-comments');
      el.id = 'comments';
      el.dataset.testid = 'late-comments';
      el.textContent = 'Late comments';
      document.body.append(el);
    });
    await expect(page.getByTestId('late-comments')).toBeHidden();
  });

  test('toggles apply live without a reload', async ({ context, setStorage }) => {
    const page = await context.newPage();
    await open(page, 'https://www.youtube.com/watch?v=abc');
    await expect(page.getByTestId('comments')).toBeVisible();
    await setStorage('sync', settings({ youtube: { comments: true } }));
    await expect(page.getByTestId('comments')).toBeHidden();
    await setStorage('sync', settings({ youtube: { comments: false } }));
    await expect(page.getByTestId('comments')).toBeVisible();
  });

  test('/shorts/ID redirects to the watch page (network navigation)', async ({
    context,
    setStorage,
  }) => {
    await setStorage('sync', settings({ youtube: { shortsRedirect: true } }));
    const page = await context.newPage();
    await page.goto('https://www.youtube.com/shorts/abc123').catch(() => {});
    await expect(page).toHaveURL('https://www.youtube.com/watch?v=abc123');
    await expect(page.getByTestId('title')).toBeVisible();
  });

  test('/shorts/ID redirects on single-page navigation too', async ({ context, setStorage }) => {
    await setStorage('sync', settings({ youtube: { shortsRedirect: true } }));
    const page = await context.newPage();
    await open(page, 'https://www.youtube.com/');
    await page.getByTestId('spa-shorts-link').click();
    await expect(page).toHaveURL('https://www.youtube.com/watch?v=spa123');
  });

  test('block mode shows the FocusCut page for Shorts', async ({
    context,
    setStorage,
    extensionId,
  }) => {
    await setStorage('sync', settings({ youtube: { shortsBlock: true, shortsRedirect: true } }));
    const page = await context.newPage();
    await page.goto('https://www.youtube.com/shorts/abc123').catch(() => {});
    await expect(page).toHaveURL(
      `chrome-extension://${extensionId}/blocked.html?preset=youtube#https://www.youtube.com/shorts/abc123`,
    );
    await expect(page.getByText('Change what FocusCut hides')).toBeVisible();
  });

  test('Shorts pages load normally when the URL toggles are off', async ({ context }) => {
    const page = await context.newPage();
    await page.goto('https://www.youtube.com/shorts/abc123');
    await expect(page.getByTestId('shorts-player')).toBeVisible();
  });
});

test.describe('Instagram preset', () => {
  test('hides Reels and the feed, keeps DMs', async ({ context, setStorage }) => {
    await setStorage('sync', settings({ instagram: { reels: true, feed: true } }));
    const page = await context.newPage();
    await open(page, 'https://www.instagram.com/');
    await expect(page.getByTestId('nav-reels')).toBeHidden();
    await expect(page.getByTestId('main')).toBeHidden();
    await expect(page.getByTestId('nav-direct')).toBeVisible();
    await expect(page.getByTestId('nav-home')).toBeVisible();

    await open(page, 'https://www.instagram.com/direct/inbox/');
    await expect(page.getByTestId('main')).toBeVisible();
    await expect(page.getByTestId('nav-reels')).toBeHidden();
  });

  test('feed selector follows single-page navigation', async ({ context, setStorage }) => {
    await setStorage('sync', settings({ instagram: { feed: true } }));
    const page = await context.newPage();
    await open(page, 'https://www.instagram.com/direct/inbox/');
    await expect(page.getByTestId('main')).toBeVisible();
    await page.evaluate(() => history.pushState({}, '', '/'));
    await expect(page.getByTestId('main')).toBeHidden();
    await page.evaluate(() => history.pushState({}, '', '/direct/t/123/'));
    await expect(page.getByTestId('main')).toBeVisible();
  });

  test('/reels/ goes to DMs', async ({ context, setStorage }) => {
    await setStorage('sync', settings({ instagram: { reels: true } }));
    const page = await context.newPage();
    await page.goto('https://www.instagram.com/reels/').catch(() => {});
    await expect(page).toHaveURL('https://www.instagram.com/direct/inbox/');
  });

  test('Explore toggle hides the tab and page', async ({ context, setStorage }) => {
    await setStorage('sync', settings({ instagram: { explore: true } }));
    const page = await context.newPage();
    await open(page, 'https://www.instagram.com/explore/');
    await expect(page.getByTestId('nav-explore')).toBeHidden();
    await expect(page.getByTestId('main')).toBeHidden();
    await expect(page.getByTestId('nav-reels')).toBeVisible();
  });
});
