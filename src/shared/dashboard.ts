export type { DashboardStats, ScanLogEntry } from './affiliate.js';

export type DashboardResponse = {
  stats: import('./affiliate.js').DashboardStats;
};

export type SelfCheckMatch = {
  url: string;
  reason: string;
  confidence: import('./affiliate.js').ConfidenceLevel;
  cleanedUrl?: string | undefined;
};

export type SelfCheckResponse = {
  hasAffiliateLinks: boolean;
  matchCount: number;
  summary: string;
  matches: SelfCheckMatch[];
};
