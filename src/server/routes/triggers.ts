import { Hono } from 'hono';
import type {
  OnAppInstallRequest,
  OnAppUpgradeRequest,
  OnAutomoderatorFilterCommentRequest,
  OnAutomoderatorFilterPostRequest,
  OnCommentCreateRequest,
  OnCommentReportRequest,
  OnCommentSubmitRequest,
  OnCommentUpdateRequest,
  OnModActionRequest,
  OnPostCreateRequest,
  OnPostReportRequest,
  OnPostSubmitRequest,
  OnPostUpdateRequest,
  TriggerResponse,
} from '@devvit/web/shared';
import { T1, T3 } from '@devvit/shared-types/tid.js';
import { prepareScanText } from '../../shared/detectAffiliateLinks.js';
import { clearActioned } from '../core/dedup.js';
import { ensureAppDashboardPost } from '../core/appPost.js';
import { sendInstallWelcome } from '../core/schedulerJobs.js';
import { getAffiliateShieldSettings } from '../core/settings.js';
import {
  scanCommentById,
  scanCommentText,
  scanPostById,
  scanPostText,
  scanRecentPosts,
} from '../core/processScan.js';

export const triggers = new Hono();

const success = (message: string) =>
  ({
    status: 'success',
    message,
  }) satisfies TriggerResponse;

const authorFromTrigger = (author?: { name?: string; karma?: number }) => ({
  authorName: author?.name,
  authorKarma: author?.karma,
});

const postTextFromTrigger = (post: {
  title?: string | undefined;
  selftext?: string | undefined;
  url?: string | undefined;
  body?: string | undefined;
  bodyHtml?: string | undefined;
}): string =>
  prepareScanText(
    post.title,
    post.selftext ?? post.body,
    post.bodyHtml,
    post.url
  );

triggers.post('/post-submit', async (c) => {
  const input = await c.req.json<OnPostSubmitRequest>();
  const config = await getAffiliateShieldSettings();

  if (!config.enabled || !config.autoScanPosts || !input.post?.id) {
    return c.json<TriggerResponse>(success('Post submit ignored'), 200);
  }

  const result = await scanPostText(postTextFromTrigger(input.post), T3(input.post.id), {
    enforce: true,
    source: 'onPostSubmit',
    author: authorFromTrigger(input.author),
  });

  return c.json<TriggerResponse>(success(result.summary), 200);
});

triggers.post('/comment-submit', async (c) => {
  const input = await c.req.json<OnCommentSubmitRequest>();
  const config = await getAffiliateShieldSettings();

  if (!config.enabled || !config.autoScanComments || !input.comment?.id) {
    return c.json<TriggerResponse>(success('Comment submit ignored'), 200);
  }

  const result = await scanCommentText(
    input.comment.body,
    T1(input.comment.id),
    {
      enforce: true,
      source: 'onCommentSubmit',
      author: authorFromTrigger(input.author),
      postId: input.post?.id ? T3(input.post.id) : undefined,
    }
  );

  return c.json<TriggerResponse>(success(result.summary), 200);
});

triggers.post('/comment-create', async (c) => {
  const input = await c.req.json<OnCommentCreateRequest>();
  const config = await getAffiliateShieldSettings();

  if (!config.enabled || !config.autoScanComments || !input.comment?.id) {
    return c.json<TriggerResponse>(success('Comment create ignored'), 200);
  }

  const result = await scanCommentById(T1(input.comment.id), {
    enforce: true,
    source: 'onCommentCreate',
  });

  return c.json<TriggerResponse>(success(result.summary), 200);
});

triggers.post('/post-update', async (c) => {
  const input = await c.req.json<OnPostUpdateRequest>();
  const config = await getAffiliateShieldSettings();

  if (!config.enabled || !config.autoScanEdits || !input.post?.id) {
    return c.json<TriggerResponse>(success('Post update ignored'), 200);
  }

  const result = await scanPostText(postTextFromTrigger(input.post), T3(input.post.id), {
    enforce: true,
    source: 'onPostUpdate',
    author: authorFromTrigger(input.author),
  });

  return c.json<TriggerResponse>(success(result.summary), 200);
});

triggers.post('/comment-update', async (c) => {
  const input = await c.req.json<OnCommentUpdateRequest>();
  const config = await getAffiliateShieldSettings();

  if (!config.enabled || !config.autoScanEdits || !input.comment?.id) {
    return c.json<TriggerResponse>(success('Comment update ignored'), 200);
  }

  const result = await scanCommentText(
    input.comment.body,
    T1(input.comment.id),
    {
      enforce: true,
      source: 'onCommentUpdate',
      author: authorFromTrigger(input.author),
      postId: input.post?.id ? T3(input.post.id) : undefined,
    }
  );

  return c.json<TriggerResponse>(success(result.summary), 200);
});

triggers.post('/post-create', async (c) => {
  const input = await c.req.json<OnPostCreateRequest>();
  const config = await getAffiliateShieldSettings();

  if (!config.enabled || !config.autoScanPosts || !input.post?.id) {
    return c.json<TriggerResponse>(success('Post create ignored'), 200);
  }

  const result = await scanPostById(T3(input.post.id), {
    enforce: true,
    source: 'onPostCreate',
  });

  return c.json<TriggerResponse>(success(result.summary), 200);
});

triggers.post('/post-report', async (c) => {
  const input = await c.req.json<OnPostReportRequest>();
  const config = await getAffiliateShieldSettings();

  if (
    !config.enabled ||
    !config.autoScanReports ||
    !input.post?.id
  ) {
    return c.json<TriggerResponse>(success('Post report ignored'), 200);
  }

  const result = await scanPostById(T3(input.post.id), {
    enforce: true,
    source: 'onPostReport',
  });

  return c.json<TriggerResponse>(success(result.summary), 200);
});

triggers.post('/comment-report', async (c) => {
  const input = await c.req.json<OnCommentReportRequest>();
  const config = await getAffiliateShieldSettings();

  if (
    !config.enabled ||
    !config.autoScanReports ||
    !input.comment?.id
  ) {
    return c.json<TriggerResponse>(success('Comment report ignored'), 200);
  }

  const result = await scanCommentById(T1(input.comment.id), {
    enforce: true,
    source: 'onCommentReport',
  });

  return c.json<TriggerResponse>(success(result.summary), 200);
});

triggers.post('/automod-filter-post', async (c) => {
  const input = await c.req.json<OnAutomoderatorFilterPostRequest>();

  if (!input.post?.id) {
    return c.json<TriggerResponse>(success('Automod post ignored'), 200);
  }

  const result = await scanPostById(T3(input.post.id), {
    enforce: true,
    source: 'onAutomoderatorFilterPost',
  });

  return c.json<TriggerResponse>(success(result.summary), 200);
});

triggers.post('/automod-filter-comment', async (c) => {
  const input = await c.req.json<OnAutomoderatorFilterCommentRequest>();

  if (!input.comment?.id) {
    return c.json<TriggerResponse>(success('Automod comment ignored'), 200);
  }

  const result = await scanCommentText(
    input.comment.body,
    T1(input.comment.id),
    {
      enforce: true,
      source: 'onAutomoderatorFilterComment',
      author: { authorName: input.author },
      postId: input.comment.postId ? T3(input.comment.postId) : undefined,
    }
  );

  return c.json<TriggerResponse>(success(result.summary), 200);
});

triggers.post('/mod-action', async (c) => {
  const input = await c.req.json<OnModActionRequest>();
  const action = input.action ?? '';

  if (action.includes('approve')) {
    const contentId =
      input.targetComment?.id ?? input.targetPost?.id ?? undefined;
    if (contentId) {
      await clearActioned(contentId);
    }
  }

  return c.json<TriggerResponse>(success('Mod action noted'), 200);
});

triggers.post('/app-install', async (c) => {
  await c.req.json<OnAppInstallRequest>();
  const config = await getAffiliateShieldSettings();

  const appPost = await ensureAppDashboardPost();
  await sendInstallWelcome(appPost);

  if (config.enabled && config.scheduledScanEnabled) {
    const result = await scanRecentPosts(config.bulkScanHours, true, 2);
    const postNote = appPost ? ' Dashboard post created.' : '';
    return c.json<TriggerResponse>(
      success(
        `Installed. Backfill scanned ${result.scanned} posts, ${result.matched} matches.${postNote}`
      ),
      200
    );
  }

  const postNote = appPost
    ? ' Affiliate Shield dashboard post created.'
    : '';
  return c.json<TriggerResponse>(
    success(`Affiliate Shield installed.${postNote}`),
    200
  );
});

triggers.post('/app-upgrade', async (c) => {
  await c.req.json<OnAppUpgradeRequest>();

  const appPost = await ensureAppDashboardPost();
  const postNote = appPost
    ? ' Dashboard post ready.'
    : '';

  return c.json<TriggerResponse>(
    success(`Affiliate Shield upgraded.${postNote}`),
    200
  );
});
