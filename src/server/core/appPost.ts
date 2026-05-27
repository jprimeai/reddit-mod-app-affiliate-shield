import { context, reddit, redis } from '@devvit/web/server';
import type { T3 } from '@devvit/shared-types/tid.js';
import { getAffiliateShieldSettings } from './settings.js';

const APP_POST_KEY = 'affiliate-shield:app-post-id';

const isMissingPostError = (error: unknown): boolean => {
  if (!(error instanceof Error)) {
    return false;
  }

  const message = error.message.toLowerCase();
  return (
    message.includes('not found') ||
    message.includes('404') ||
    message.includes('does not exist')
  );
};

export type AppDashboardPost = {
  id: T3;
  permalink: string;
};

export const ensureAppDashboardPost = async (): Promise<
  AppDashboardPost | undefined
> => {
  const storedId = await redis.get(APP_POST_KEY);
  if (storedId) {
    try {
      const existing = await reddit.getPostById(storedId as T3);
      return { id: existing.id, permalink: existing.permalink };
    } catch (error) {
      if (!isMissingPostError(error)) {
        console.error('Failed to verify existing app post', error);
        return undefined;
      }
      await redis.del(APP_POST_KEY);
    }
  }

  try {
    const config = await getAffiliateShieldSettings();
    const post = await reddit.submitCustomPost({
      subredditName: context.subredditName,
      title: 'Affiliate Shield',
      entry: 'default',
      textFallback: {
        text:
          config.publicRulesText.trim() ||
          'Affiliate Shield — detect and moderate affiliate links in this community. Open this post for the mod dashboard and link self-check.',
      },
    });

    await redis.set(APP_POST_KEY, post.id);
    return { id: post.id, permalink: post.permalink };
  } catch (error) {
    console.error('Failed to create Affiliate Shield app post', error);
    return undefined;
  }
};

export const getAppDashboardPostId = async (): Promise<T3 | undefined> => {
  const storedId = await redis.get(APP_POST_KEY);
  return storedId ? (storedId as T3) : undefined;
};
