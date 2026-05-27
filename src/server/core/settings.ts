import { settings } from '@devvit/web/server';
import { applyCompliancePreset } from '../../shared/compliancePresets.js';
import {
  DEFAULT_AFFILIATE_SHIELD_SETTINGS,
  isCompliancePreset,
  isConfidenceLevel,
  isDetectionSensitivity,
  isModerationAction,
  type AffiliateShieldSettings,
  type CompliancePreset,
  type ConfidenceLevel,
  type DetectionSensitivity,
  type ModerationAction,
} from '../../shared/affiliate.js';
import { parseEnabledNetworks } from '../../shared/networks.js';

const readBoolean = (value: unknown, fallback: boolean): boolean =>
  typeof value === 'boolean' ? value : fallback;

const readModerationAction = (
  value: unknown,
  fallback: ModerationAction
): ModerationAction =>
  isModerationAction(value) ? value : fallback;

const readSensitivity = (
  value: unknown,
  fallback: DetectionSensitivity
): DetectionSensitivity =>
  isDetectionSensitivity(value) ? value : fallback;

const readConfidence = (
  value: unknown,
  fallback: ConfidenceLevel
): ConfidenceLevel => (isConfidenceLevel(value) ? value : fallback);

const readPreset = (value: unknown, fallback: CompliancePreset): CompliancePreset =>
  isCompliancePreset(value) ? value : fallback;

const readString = (value: unknown, fallback: string): string =>
  typeof value === 'string' ? value : fallback;

const readNumber = (value: unknown, fallback: number): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback;

export const getAffiliateShieldSettings =
  async (): Promise<AffiliateShieldSettings> => {
    const values = await settings.getAll<Record<string, unknown>>();

    const base: AffiliateShieldSettings = {
      enabled: readBoolean(values.enabled, DEFAULT_AFFILIATE_SHIELD_SETTINGS.enabled),
      compliancePreset: readPreset(
        values.compliancePreset,
        DEFAULT_AFFILIATE_SHIELD_SETTINGS.compliancePreset
      ),
      humanInTheLoop: readBoolean(
        values.humanInTheLoop,
        DEFAULT_AFFILIATE_SHIELD_SETTINGS.humanInTheLoop
      ),
      enabledNetworks: parseEnabledNetworks(values.enabledNetworks),
      minConfidenceToAction: readConfidence(
        values.minConfidenceToAction,
        DEFAULT_AFFILIATE_SHIELD_SETTINGS.minConfidenceToAction
      ),
      cleanLinkMode: readBoolean(
        values.cleanLinkMode,
        DEFAULT_AFFILIATE_SHIELD_SETTINGS.cleanLinkMode
      ),
      postAction: readModerationAction(
        values.postAction,
        DEFAULT_AFFILIATE_SHIELD_SETTINGS.postAction
      ),
      commentAction: readModerationAction(
        values.commentAction,
        DEFAULT_AFFILIATE_SHIELD_SETTINGS.commentAction
      ),
      linkPostAction: readModerationAction(
        values.linkPostAction,
        DEFAULT_AFFILIATE_SHIELD_SETTINGS.linkPostAction
      ),
      autoScanPosts: readBoolean(
        values.autoScanPosts,
        DEFAULT_AFFILIATE_SHIELD_SETTINGS.autoScanPosts
      ),
      autoScanComments: readBoolean(
        values.autoScanComments,
        DEFAULT_AFFILIATE_SHIELD_SETTINGS.autoScanComments
      ),
      autoScanEdits: readBoolean(
        values.autoScanEdits,
        DEFAULT_AFFILIATE_SHIELD_SETTINGS.autoScanEdits
      ),
      autoScanReports: readBoolean(
        values.autoScanReports,
        DEFAULT_AFFILIATE_SHIELD_SETTINGS.autoScanReports
      ),
      sensitivity: readSensitivity(
        values.sensitivity,
        DEFAULT_AFFILIATE_SHIELD_SETTINGS.sensitivity
      ),
      customAffiliateDomains: readString(
        values.customAffiliateDomains,
        DEFAULT_AFFILIATE_SHIELD_SETTINGS.customAffiliateDomains
      ),
      allowedDomains: readString(
        values.allowedDomains,
        DEFAULT_AFFILIATE_SHIELD_SETTINGS.allowedDomains
      ),
      allowedUsers: readString(
        values.allowedUsers,
        DEFAULT_AFFILIATE_SHIELD_SETTINGS.allowedUsers
      ),
      excludeModerators: readBoolean(
        values.excludeModerators,
        DEFAULT_AFFILIATE_SHIELD_SETTINGS.excludeModerators
      ),
      excludeApprovedSubmitters: readBoolean(
        values.excludeApprovedSubmitters,
        DEFAULT_AFFILIATE_SHIELD_SETTINGS.excludeApprovedSubmitters
      ),
      minimumKarma: readNumber(
        values.minimumKarma,
        DEFAULT_AFFILIATE_SHIELD_SETTINGS.minimumKarma
      ),
      minimumAccountAgeDays: readNumber(
        values.minimumAccountAgeDays,
        DEFAULT_AFFILIATE_SHIELD_SETTINGS.minimumAccountAgeDays
      ),
      resolveShortUrls: readBoolean(
        values.resolveShortUrls,
        DEFAULT_AFFILIATE_SHIELD_SETTINGS.resolveShortUrls
      ),
      notifyModMail: readBoolean(
        values.notifyModMail,
        DEFAULT_AFFILIATE_SHIELD_SETTINGS.notifyModMail
      ),
      postRemovalComment: readBoolean(
        values.postRemovalComment,
        DEFAULT_AFFILIATE_SHIELD_SETTINGS.postRemovalComment
      ),
      distinguishRemovalComment: readBoolean(
        values.distinguishRemovalComment,
        DEFAULT_AFFILIATE_SHIELD_SETTINGS.distinguishRemovalComment
      ),
      stickyRemovalComment: readBoolean(
        values.stickyRemovalComment,
        DEFAULT_AFFILIATE_SHIELD_SETTINGS.stickyRemovalComment
      ),
      customReportReason: readString(
        values.customReportReason,
        DEFAULT_AFFILIATE_SHIELD_SETTINGS.customReportReason
      ),
      customRemovalComment: readString(
        values.customRemovalComment,
        DEFAULT_AFFILIATE_SHIELD_SETTINGS.customRemovalComment
      ),
      publicRulesText: readString(
        values.publicRulesText,
        DEFAULT_AFFILIATE_SHIELD_SETTINGS.publicRulesText
      ),
      wikiUrl: readString(values.wikiUrl, DEFAULT_AFFILIATE_SHIELD_SETTINGS.wikiUrl),
      strikeEscalationEnabled: readBoolean(
        values.strikeEscalationEnabled,
        DEFAULT_AFFILIATE_SHIELD_SETTINGS.strikeEscalationEnabled
      ),
      strikeThreshold: readNumber(
        values.strikeThreshold,
        DEFAULT_AFFILIATE_SHIELD_SETTINGS.strikeThreshold
      ),
      strikeDecayDays: readNumber(
        values.strikeDecayDays,
        DEFAULT_AFFILIATE_SHIELD_SETTINGS.strikeDecayDays
      ),
      dedupWindowMinutes: readNumber(
        values.dedupWindowMinutes,
        DEFAULT_AFFILIATE_SHIELD_SETTINGS.dedupWindowMinutes
      ),
      scheduledScanEnabled: readBoolean(
        values.scheduledScanEnabled,
        DEFAULT_AFFILIATE_SHIELD_SETTINGS.scheduledScanEnabled
      ),
      weeklyDigestEnabled: readBoolean(
        values.weeklyDigestEnabled,
        DEFAULT_AFFILIATE_SHIELD_SETTINGS.weeklyDigestEnabled
      ),
      bulkScanHours: readNumber(
        values.bulkScanHours,
        DEFAULT_AFFILIATE_SHIELD_SETTINGS.bulkScanHours
      ),
      webhookUrl: readString(
        values.webhookUrl,
        DEFAULT_AFFILIATE_SHIELD_SETTINGS.webhookUrl
      ),
      showPublicStats: readBoolean(
        values.showPublicStats,
        DEFAULT_AFFILIATE_SHIELD_SETTINGS.showPublicStats
      ),
    };

    return applyCompliancePreset(base);
  };
