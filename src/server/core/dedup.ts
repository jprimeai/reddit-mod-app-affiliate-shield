import { redis } from '@devvit/web/server';

const actionKey = (contentId: string) => `affiliate-shield:actioned:${contentId}`;

export const wasRecentlyActioned = async (
  contentId: string
): Promise<boolean> => {
  const value = await redis.get(actionKey(contentId));
  return value === '1';
};

export const markActioned = async (
  contentId: string,
  dedupWindowMinutes: number
): Promise<void> => {
  if (dedupWindowMinutes <= 0) {
    return;
  }

  await redis.set(actionKey(contentId), '1', {
    expiration: new Date(Date.now() + dedupWindowMinutes * 60_000),
  });
};

export const clearActioned = async (contentId: string): Promise<void> => {
  await redis.del(actionKey(contentId));
};
