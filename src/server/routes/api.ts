import { Hono } from 'hono';
import type {
  DashboardResponse,
  SelfCheckResponse,
} from '../../shared/dashboard.js';
import { getDashboardStats } from '../core/auditLog.js';
import { scanSelfCheck } from '../core/processScan.js';
import { getAffiliateShieldSettings } from '../core/settings.js';

export const api = new Hono();

api.get('/dashboard', async (c) => {
  const [stats, config] = await Promise.all([
    getDashboardStats(),
    getAffiliateShieldSettings(),
  ]);

  const publicStats = config.showPublicStats
    ? stats
    : {
        totalScans: stats.totalScans,
        totalMatches: stats.totalMatches,
        totalActions: stats.totalActions,
        recentHits: [],
        topDomains: [],
      };

  return c.json<
    DashboardResponse & {
      publicRulesText: string;
      wikiUrl: string;
      showPublicStats: boolean;
    }
  >(
    {
      stats: publicStats,
      publicRulesText: config.publicRulesText,
      wikiUrl: config.wikiUrl,
      showPublicStats: config.showPublicStats,
    },
    200
  );
});

api.post('/self-check', async (c) => {
  const body = await c.req.json<{ text?: string }>();
  const result = await scanSelfCheck(body.text ?? '');

  return c.json<SelfCheckResponse>(
    {
      hasAffiliateLinks: result.hasAffiliateLinks,
      matchCount: result.matches.length,
      summary: result.summary,
      matches: result.matches.map((match) => ({
        url: match.url,
        reason: match.reason,
        confidence: match.confidence,
        cleanedUrl: match.cleanedUrl,
      })),
    },
    200
  );
});
