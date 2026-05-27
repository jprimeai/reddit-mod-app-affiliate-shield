import { Hono } from 'hono';
import type { MenuItemRequest, UiResponse } from '@devvit/web/shared';
import { reddit } from '@devvit/web/server';
import { T1, T3 } from '@devvit/shared-types/tid.js';
import {
  appealAndWhitelist,
  approveContent,
  clearUserStrikes,
} from '../core/appeals.js';
import { getAffiliateShieldSettings } from '../core/settings.js';
import {
  scanAllCommentsOnPost,
  scanCommentById,
  scanPostById,
  scanPostThread,
  scanRecentPosts,
  scanSelfCheck,
} from '../core/processScan.js';

export const menu = new Hono();

menu.post('/scan-affiliate-links', async (c) => {
  const config = await getAffiliateShieldSettings();
  if (!config.enabled) {
    return c.json<UiResponse>(
      {
        showToast: 'Affiliate Shield is disabled in subreddit settings.',
      },
      200
    );
  }

  const { location, targetId } = await c.req.json<MenuItemRequest>();

  try {
    if (location === 'post') {
      const result = await scanPostById(T3(targetId), {
        enforce: true,
        source: 'menu-post-scan',
      });
      return c.json<UiResponse>({ showToast: result.summary }, 200);
    }

    if (location === 'comment') {
      const result = await scanCommentById(T1(targetId), {
        enforce: true,
        source: 'menu-comment-scan',
      });
      return c.json<UiResponse>({ showToast: result.summary }, 200);
    }

    return c.json<UiResponse>(
      {
        showToast: 'Open this tool from a post or comment menu.',
      },
      200
    );
  } catch (error) {
    console.error('Affiliate scan failed:', error);
    return c.json<UiResponse>(
      {
        showToast: 'Failed to scan content for affiliate links.',
      },
      400
    );
  }
});

menu.post('/scan-post-comments', async (c) => {
  const config = await getAffiliateShieldSettings();
  if (!config.enabled) {
    return c.json<UiResponse>(
      { showToast: 'Affiliate Shield is disabled in subreddit settings.' },
      200
    );
  }

  const { targetId } = await c.req.json<MenuItemRequest>();

  try {
    const result = await scanAllCommentsOnPost(T3(targetId), true);
    return c.json<UiResponse>(
      {
        showToast: `Scanned ${result.scanned} comments. Found ${result.matched} with affiliate links.`,
      },
      200
    );
  } catch (error) {
    console.error('Post comment scan failed:', error);
    return c.json<UiResponse>(
      { showToast: 'Failed to scan post comments.' },
      400
    );
  }
});

menu.post('/scan-post-thread', async (c) => {
  const config = await getAffiliateShieldSettings();
  if (!config.enabled) {
    return c.json<UiResponse>(
      { showToast: 'Affiliate Shield is disabled in subreddit settings.' },
      200
    );
  }

  const { targetId } = await c.req.json<MenuItemRequest>();

  try {
    const result = await scanPostThread(T3(targetId), true);
    return c.json<UiResponse>(
      {
        showToast: `Thread scan: ${result.scanned} items, ${result.matched} with affiliate links.`,
      },
      200
    );
  } catch (error) {
    console.error('Thread scan failed:', error);
    return c.json<UiResponse>({ showToast: 'Failed to scan thread.' }, 400);
  }
});

menu.post('/scan-recent-posts', async (c) => {
  const config = await getAffiliateShieldSettings();
  if (!config.enabled) {
    return c.json<UiResponse>(
      { showToast: 'Affiliate Shield is disabled in subreddit settings.' },
      200
    );
  }

  try {
    const result = await scanRecentPosts(config.bulkScanHours, true);
    return c.json<UiResponse>(
      {
        showToast: `Scanned ${result.scanned} recent posts. Found ${result.matched} with affiliate links.`,
      },
      200
    );
  } catch (error) {
    console.error('Recent post scan failed:', error);
    return c.json<UiResponse>(
      { showToast: 'Failed to scan recent posts.' },
      400
    );
  }
});

menu.post('/appeal-whitelist', async (c) => {
  const { location, targetId } = await c.req.json<MenuItemRequest>();

  if (location !== 'post' && location !== 'comment') {
    return c.json<UiResponse>(
      { showToast: 'Open this from a post or comment.' },
      200
    );
  }

  try {
    const contentId =
      location === 'post' ? T3(targetId) : T1(targetId);
    const scanResult =
      location === 'post'
        ? await scanPostById(contentId as T3, {
            enforce: false,
            source: 'menu-appeal',
          })
        : await scanCommentById(contentId as T1, {
            enforce: false,
            source: 'menu-appeal',
          });

    const message = await appealAndWhitelist(
      contentId,
      scanResult.matches.map((match) => match.url)
    );

    return c.json<UiResponse>({ showToast: message }, 200);
  } catch (error) {
    console.error('Appeal failed:', error);
    return c.json<UiResponse>({ showToast: 'Failed to process appeal.' }, 400);
  }
});

menu.post('/approve-content', async (c) => {
  const { location, targetId } = await c.req.json<MenuItemRequest>();

  if (location !== 'post' && location !== 'comment') {
    return c.json<UiResponse>(
      { showToast: 'Open this from a post or comment.' },
      200
    );
  }

  try {
    const contentId =
      location === 'post' ? T3(targetId) : T1(targetId);
    await approveContent(contentId);
    return c.json<UiResponse>({ showToast: 'Content approved.' }, 200);
  } catch (error) {
    console.error('Approve failed:', error);
    return c.json<UiResponse>({ showToast: 'Failed to approve content.' }, 400);
  }
});

menu.post('/clear-strikes', async (c) => {
  const { location, targetId } = await c.req.json<MenuItemRequest>();

  if (location !== 'comment') {
    return c.json<UiResponse>(
      { showToast: 'Open this from a comment to clear that author\'s strikes.' },
      200
    );
  }

  try {
    const comment = await reddit.getCommentById(T1(targetId));
    const message = await clearUserStrikes(comment.authorName);
    return c.json<UiResponse>({ showToast: message }, 200);
  } catch (error) {
    console.error('Clear strikes failed:', error);
    return c.json<UiResponse>({ showToast: 'Failed to clear strikes.' }, 400);
  }
});

menu.post('/self-check', async (c) => {
  const config = await getAffiliateShieldSettings();
  if (!config.enabled) {
    return c.json<UiResponse>(
      { showToast: 'Affiliate Shield is disabled.' },
      200
    );
  }

  const { location, targetId } = await c.req.json<MenuItemRequest>();

  try {
    let text = '';
    if (location === 'post') {
      const post = await reddit.getPostById(T3(targetId));
      text = [post.title, post.body ?? '', post.url ?? ''].filter(Boolean).join('\n');
    } else if (location === 'comment') {
      const comment = await reddit.getCommentById(T1(targetId));
      text = comment.body;
    } else {
      return c.json<UiResponse>(
        { showToast: 'Open self-check from a post or comment.' },
        200
      );
    }

    const result = await scanSelfCheck(text);
    return c.json<UiResponse>({ showToast: result.summary }, 200);
  } catch (error) {
    console.error('Self-check failed:', error);
    return c.json<UiResponse>({ showToast: 'Self-check failed.' }, 400);
  }
});
