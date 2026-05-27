import { redis } from '@devvit/web/server';
import type { T1, T3 } from '@devvit/shared-types/tid.js';
import type { ModerationAction } from '../../shared/affiliate.js';
import type { AffiliateMatch } from '../../shared/affiliate.js';

export type RetryJob = {
  contentType: 'post' | 'comment';
  contentId: T1 | T3;
  action: ModerationAction;
  matches: AffiliateMatch[];
  authorName?: string | undefined;
  postId?: T3 | undefined;
  attempts: number;
};

const RETRY_KEY = 'affiliate-shield:retry-queue';

export const enqueueRetry = async (
  job: Omit<RetryJob, 'attempts'>,
  delayMinutes = 5
): Promise<void> => {
  const payload: RetryJob = { ...job, attempts: 1 };
  await redis.zAdd(RETRY_KEY, {
    score: Date.now() + delayMinutes * 60_000,
    member: JSON.stringify(payload),
  });
};

export const pullDueRetries = async (): Promise<RetryJob[]> => {
  const due = await redis.zRange(RETRY_KEY, 0, Date.now(), {
    by: 'score',
  });

  const jobs: RetryJob[] = [];
  for (const row of due) {
    try {
      jobs.push(JSON.parse(row.member) as RetryJob);
      await redis.zRem(RETRY_KEY, [row.member]);
    } catch {
      await redis.zRem(RETRY_KEY, [row.member]);
    }
  }

  return jobs;
};

export const requeueRetry = async (job: RetryJob): Promise<void> => {
  if (job.attempts >= 3) {
    return;
  }

  await redis.zAdd(RETRY_KEY, {
    score: Date.now() + 15 * 60_000,
    member: JSON.stringify({ ...job, attempts: job.attempts + 1 }),
  });
};
