import { context, reddit } from '@devvit/web/server';
import type { T1, T3 } from '@devvit/shared-types/tid.js';
import type { AppDashboardPost } from './appPost.js';
import { getWeeklyDigestSummary } from './auditLog.js';
import { getAffiliateShieldSettings } from './settings.js';
import { applyModerationAction } from './moderation.js';
import { pullDueRetries, requeueRetry, type RetryJob } from './retryQueue.js';

const fetchThing = async (job: RetryJob) => {
  if (job.contentType === 'comment') {
    return reddit.getCommentById(job.contentId as T1);
  }
  return reddit.getPostById(job.contentId as T3);
};

export const processRetryQueue = async (): Promise<number> => {
  const jobs = await pullDueRetries();
  if (jobs.length === 0) {
    return 0;
  }

  const config = await getAffiliateShieldSettings();
  let processed = 0;

  for (const job of jobs) {
    try {
      const thing = await fetchThing(job);
      await applyModerationAction(thing, job.action, config, job.matches, {
        contentLabel: `${job.contentType} ${job.contentId} (retry)`,
        authorName: job.authorName,
        contentId: job.contentId,
        postId: job.postId,
      });
      processed += 1;
    } catch (error) {
      console.error('Retry job failed', job.contentId, error);
      await requeueRetry(job);
    }
  }

  return processed;
};

export const sendWeeklyDigest = async (): Promise<void> => {
  const config = await getAffiliateShieldSettings();
  if (!config.enabled || !config.weeklyDigestEnabled) {
    return;
  }

  const body = await getWeeklyDigestSummary();

  await reddit.modMail.createModNotification({
    subredditId: context.subredditId,
    subject: 'Affiliate Shield weekly digest',
    bodyMarkdown: body,
  });

  if (config.webhookUrl.trim()) {
    await fetch(config.webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: body.replace(/\*\*/g, '') }),
    }).catch((error) => {
      console.warn('Weekly digest webhook failed', error);
    });
  }
};

export const sendInstallWelcome = async (
  appPost?: AppDashboardPost | undefined
): Promise<void> => {
  const dashboardUrl = appPost
    ? `https://www.reddit.com${appPost.permalink}`
    : undefined;
  const postLine = dashboardUrl
    ? `Open the [Affiliate Shield dashboard](${dashboardUrl}) for stats and link self-check.`
    : 'Open the Affiliate Shield app post for stats and link self-check.';

  await reddit.modMail.createModNotification({
    subredditId: context.subredditId,
    subject: 'Affiliate Shield installed',
    bodyMarkdown: [
      'Thanks for installing **Affiliate Shield**.',
      '',
      'Configure detection and actions in **Community app settings**, then use the mod menu to scan posts and comments.',
      '',
      postLine,
    ].join('\n'),
  });
};
