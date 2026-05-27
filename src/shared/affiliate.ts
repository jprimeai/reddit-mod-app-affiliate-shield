import type { AffiliateNetwork } from './networks.js';

export type ModerationAction =
  | 'remove'
  | 'spam'
  | 'report'
  | 'lock'
  | 'warn'
  | 'none';

export type DetectionSensitivity = 'networks_only' | 'standard' | 'strict';

export type ConfidenceLevel = 'low' | 'medium' | 'high';

export type CompliancePreset =
  | 'custom'
  | 'strict_commerce'
  | 'report_only'
  | 'warn_first'
  | 'links_banned';

export type ContentType = 'post' | 'comment';

export type AffiliateMatch = {
  url: string;
  reason: string;
  confidence: ConfidenceLevel;
  network?: AffiliateNetwork | undefined;
  cleanedUrl?: string | undefined;
};

export type AffiliateScanResult = {
  hasAffiliateLinks: boolean;
  matches: AffiliateMatch[];
  isLinkOnlyPost?: boolean;
};

export type ScanLogEntry = {
  id: string;
  timestamp: number;
  source: string;
  contentType: ContentType;
  contentId: string;
  authorName?: string;
  matchCount: number;
  matches: AffiliateMatch[];
  actionTaken?: string;
  skippedReason?: string;
};

export type DashboardStats = {
  totalScans: number;
  totalMatches: number;
  totalActions: number;
  recentHits: ScanLogEntry[];
  topDomains: { domain: string; count: number }[];
  weekScans?: number;
  weekActions?: number;
};

export type AffiliateShieldSettings = {
  enabled: boolean;
  compliancePreset: CompliancePreset;
  humanInTheLoop: boolean;
  enabledNetworks: AffiliateNetwork[];
  minConfidenceToAction: ConfidenceLevel;
  cleanLinkMode: boolean;
  postAction: ModerationAction;
  commentAction: ModerationAction;
  linkPostAction: ModerationAction;
  autoScanPosts: boolean;
  autoScanComments: boolean;
  autoScanEdits: boolean;
  autoScanReports: boolean;
  sensitivity: DetectionSensitivity;
  customAffiliateDomains: string;
  allowedDomains: string;
  allowedUsers: string;
  excludeModerators: boolean;
  excludeApprovedSubmitters: boolean;
  minimumKarma: number;
  minimumAccountAgeDays: number;
  resolveShortUrls: boolean;
  notifyModMail: boolean;
  postRemovalComment: boolean;
  distinguishRemovalComment: boolean;
  stickyRemovalComment: boolean;
  customReportReason: string;
  customRemovalComment: string;
  publicRulesText: string;
  wikiUrl: string;
  strikeEscalationEnabled: boolean;
  strikeThreshold: number;
  strikeDecayDays: number;
  dedupWindowMinutes: number;
  scheduledScanEnabled: boolean;
  weeklyDigestEnabled: boolean;
  bulkScanHours: number;
  webhookUrl: string;
  showPublicStats: boolean;
};

export const DEFAULT_AFFILIATE_SHIELD_SETTINGS: AffiliateShieldSettings = {
  enabled: true,
  compliancePreset: 'custom',
  humanInTheLoop: false,
  enabledNetworks: ['amazon', 'ebay', 'affiliate_networks', 'shorteners', 'tracking_params'],
  minConfidenceToAction: 'medium',
  cleanLinkMode: false,
  postAction: 'report',
  commentAction: 'report',
  linkPostAction: 'report',
  autoScanPosts: true,
  autoScanComments: true,
  autoScanEdits: true,
  autoScanReports: true,
  sensitivity: 'standard',
  customAffiliateDomains: '',
  allowedDomains: '',
  allowedUsers: '',
  excludeModerators: true,
  excludeApprovedSubmitters: false,
  minimumKarma: 0,
  minimumAccountAgeDays: 0,
  resolveShortUrls: false,
  notifyModMail: false,
  postRemovalComment: false,
  distinguishRemovalComment: true,
  stickyRemovalComment: false,
  customReportReason: '',
  customRemovalComment:
    'Affiliate links are not allowed in this community. Please repost without affiliate tracking parameters.',
  publicRulesText:
    'This community uses Affiliate Shield to detect affiliate links in posts and comments.',
  wikiUrl: '',
  strikeEscalationEnabled: false,
  strikeThreshold: 3,
  strikeDecayDays: 90,
  dedupWindowMinutes: 60,
  scheduledScanEnabled: true,
  weeklyDigestEnabled: true,
  bulkScanHours: 24,
  webhookUrl: '',
  showPublicStats: true,
};

export const MODERATION_ACTIONS: ModerationAction[] = [
  'remove',
  'spam',
  'report',
  'lock',
  'warn',
  'none',
];

export const DETECTION_SENSITIVITIES: DetectionSensitivity[] = [
  'networks_only',
  'standard',
  'strict',
];

export const CONFIDENCE_LEVELS: ConfidenceLevel[] = ['low', 'medium', 'high'];

export const COMPLIANCE_PRESETS: CompliancePreset[] = [
  'custom',
  'strict_commerce',
  'report_only',
  'warn_first',
  'links_banned',
];

export const isModerationAction = (value: unknown): value is ModerationAction =>
  typeof value === 'string' &&
  MODERATION_ACTIONS.includes(value as ModerationAction);

export const isDetectionSensitivity = (
  value: unknown
): value is DetectionSensitivity =>
  typeof value === 'string' &&
  DETECTION_SENSITIVITIES.includes(value as DetectionSensitivity);

export const isConfidenceLevel = (value: unknown): value is ConfidenceLevel =>
  typeof value === 'string' &&
  CONFIDENCE_LEVELS.includes(value as ConfidenceLevel);

export const isCompliancePreset = (value: unknown): value is CompliancePreset =>
  typeof value === 'string' &&
  COMPLIANCE_PRESETS.includes(value as CompliancePreset);

export const confidenceMeetsThreshold = (
  match: ConfidenceLevel,
  threshold: ConfidenceLevel
): boolean => {
  const rank: Record<ConfidenceLevel, number> = {
    low: 1,
    medium: 2,
    high: 3,
  };
  return rank[match] >= rank[threshold];
};
