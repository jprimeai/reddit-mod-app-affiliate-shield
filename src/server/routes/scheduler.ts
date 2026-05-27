import { Hono } from 'hono';
import { getAffiliateShieldSettings } from '../core/settings.js';
import {
  processRetryQueue,
  sendWeeklyDigest,
} from '../core/schedulerJobs.js';
import { scanRecentPosts } from '../core/processScan.js';

type SchedulerTaskRequest = {
  name: string;
  data?: Record<string, unknown>;
};

type SchedulerTaskResponse = Record<string, never>;

export const scheduler = new Hono();

scheduler.post('/scan-recent-posts', async (c) => {
  const input = await c.req.json<SchedulerTaskRequest>();
  const config = await getAffiliateShieldSettings();

  if (!config.enabled || !config.scheduledScanEnabled) {
    return c.json<SchedulerTaskResponse>({}, 200);
  }

  const hours =
    typeof input.data?.hours === 'number'
      ? input.data.hours
      : config.bulkScanHours;
  const pages =
    typeof input.data?.pages === 'number' ? input.data.pages : 1;

  const result = await scanRecentPosts(hours, true, pages);
  console.log('Scheduled affiliate scan complete', result);

  return c.json<SchedulerTaskResponse>({}, 200);
});

scheduler.post('/weekly-digest', async (c) => {
  await c.req.json<SchedulerTaskRequest>();
  await sendWeeklyDigest();
  return c.json<SchedulerTaskResponse>({}, 200);
});

scheduler.post('/process-retries', async (c) => {
  await c.req.json<SchedulerTaskRequest>();
  const processed = await processRetryQueue();
  console.log('Processed retry jobs', processed);
  return c.json<SchedulerTaskResponse>({}, 200);
});

scheduler.post('/historical-backfill', async (c) => {
  const input = await c.req.json<SchedulerTaskRequest>();
  const config = await getAffiliateShieldSettings();

  if (!config.enabled) {
    return c.json<SchedulerTaskResponse>({}, 200);
  }

  const hours =
    typeof input.data?.hours === 'number'
      ? input.data.hours
      : config.bulkScanHours * 7;
  const pages =
    typeof input.data?.pages === 'number' ? input.data.pages : 5;

  const result = await scanRecentPosts(hours, true, pages);
  console.log('Historical backfill complete', result);

  return c.json<SchedulerTaskResponse>({}, 200);
});
