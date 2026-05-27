import { redis } from '@devvit/web/server';
import type { ScanLogEntry } from '../../shared/affiliate.js';

const LOG_KEY = 'affiliate-shield:logs';
const STATS_SCANS = 'affiliate-shield:stats:scans';
const STATS_MATCHES = 'affiliate-shield:stats:matches';
const STATS_ACTIONS = 'affiliate-shield:stats:actions';
const DOMAIN_STATS_KEY = 'affiliate-shield:stats:domains';
const MAX_LOGS = 100;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

const getHostname = (url: string): string | undefined => {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return undefined;
  }
};

const parseLogEntry = (member: string): ScanLogEntry | undefined => {
  try {
    return JSON.parse(member) as ScanLogEntry;
  } catch {
    return undefined;
  }
};

const trimLogs = async (): Promise<void> => {
  const count = await redis.zCard(LOG_KEY);
  if (count <= MAX_LOGS) {
    return;
  }

  await redis.zRemRangeByRank(LOG_KEY, 0, count - MAX_LOGS - 1);
};

export const recordScanLog = async (entry: ScanLogEntry): Promise<void> => {
  await redis.zAdd(LOG_KEY, {
    score: entry.timestamp,
    member: JSON.stringify(entry),
  });
  await trimLogs();
  await redis.incrBy(STATS_SCANS, 1);

  if (entry.matchCount > 0) {
    await redis.incrBy(STATS_MATCHES, entry.matchCount);
  }

  if (entry.actionTaken) {
    await redis.incrBy(STATS_ACTIONS, 1);
  }

  for (const match of entry.matches) {
    const hostname = getHostname(match.url);
    if (hostname) {
      await redis.hIncrBy(DOMAIN_STATS_KEY, hostname, 1);
    }
  }
};

const getRecentLogMembers = async (count: number): Promise<ScanLogEntry[]> => {
  const rows = await redis.zRange(LOG_KEY, 0, count - 1, {
    by: 'rank',
    reverse: true,
  });

  return rows
    .map((row) => parseLogEntry(row.member))
    .filter((entry): entry is ScanLogEntry => entry !== undefined);
};

const getWeekStats = (logs: ScanLogEntry[]) => {
  const cutoff = Date.now() - WEEK_MS;
  const weekLogs = logs.filter((entry) => entry.timestamp >= cutoff);

  return {
    weekScans: weekLogs.length,
    weekActions: weekLogs.filter((entry) => Boolean(entry.actionTaken)).length,
  };
};

export const getRecentLogs = async (): Promise<ScanLogEntry[]> =>
  getRecentLogMembers(50);

export const getDashboardStats = async () => {
  const [totalScans, totalMatches, totalActions, domainHash, recentHits] =
    await Promise.all([
      redis.get(STATS_SCANS),
      redis.get(STATS_MATCHES),
      redis.get(STATS_ACTIONS),
      redis.hGetAll(DOMAIN_STATS_KEY),
      getRecentLogs(),
    ]);

  const topDomains = Object.entries(domainHash)
    .map(([domain, count]) => ({
      domain,
      count: Number.parseInt(count, 10) || 0,
    }))
    .sort((left, right) => right.count - left.count)
    .slice(0, 10);

  const weekStats = getWeekStats(recentHits);

  return {
    totalScans: Number.parseInt(totalScans ?? '0', 10) || 0,
    totalMatches: Number.parseInt(totalMatches ?? '0', 10) || 0,
    totalActions: Number.parseInt(totalActions ?? '0', 10) || 0,
    recentHits: recentHits.slice(0, 10),
    topDomains,
    ...weekStats,
  };
};

export const getWeeklyDigestSummary = async (): Promise<string> => {
  const stats = await getDashboardStats();
  const topDomainLines =
    stats.topDomains.length > 0
      ? stats.topDomains
          .slice(0, 5)
          .map((entry) => `- ${entry.domain}: ${entry.count}`)
          .join('\n')
      : '- No domain data yet';

  return [
    '**Affiliate Shield — weekly digest**',
    '',
    `Scans this week: **${stats.weekScans ?? 0}**`,
    `Actions this week: **${stats.weekActions ?? 0}**`,
    `All-time scans: ${stats.totalScans}`,
    `All-time matches: ${stats.totalMatches}`,
    '',
    '**Top domains:**',
    topDomainLines,
  ].join('\n');
};
