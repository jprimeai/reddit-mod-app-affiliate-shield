import type {
  AffiliateShieldSettings,
  CompliancePreset,
  ModerationAction,
} from './affiliate.js';

type PresetPatch = Partial<
  Pick<
    AffiliateShieldSettings,
    | 'sensitivity'
    | 'postAction'
    | 'commentAction'
    | 'linkPostAction'
    | 'humanInTheLoop'
    | 'minConfidenceToAction'
  >
>;

const PRESETS: Record<Exclude<CompliancePreset, 'custom'>, PresetPatch> = {
  strict_commerce: {
    sensitivity: 'strict',
    postAction: 'remove',
    commentAction: 'remove',
    linkPostAction: 'spam',
    humanInTheLoop: false,
    minConfidenceToAction: 'medium',
  },
  report_only: {
    sensitivity: 'standard',
    postAction: 'report',
    commentAction: 'report',
    linkPostAction: 'report',
    humanInTheLoop: true,
    minConfidenceToAction: 'low',
  },
  warn_first: {
    sensitivity: 'standard',
    postAction: 'warn',
    commentAction: 'warn',
    linkPostAction: 'warn',
    humanInTheLoop: false,
    minConfidenceToAction: 'medium',
  },
  links_banned: {
    sensitivity: 'strict',
    postAction: 'remove',
    commentAction: 'remove',
    linkPostAction: 'remove',
    humanInTheLoop: false,
    minConfidenceToAction: 'low',
  },
};

export const applyCompliancePreset = (
  settings: AffiliateShieldSettings
): AffiliateShieldSettings => {
  if (settings.compliancePreset === 'custom') {
    return settings;
  }

  return {
    ...settings,
    ...PRESETS[settings.compliancePreset],
  };
};

export const coerceHumanInTheLoopAction = (
  action: ModerationAction,
  humanInTheLoop: boolean
): ModerationAction => {
  if (!humanInTheLoop) {
    return action;
  }

  if (action === 'remove' || action === 'spam' || action === 'lock') {
    return 'report';
  }

  return action;
};
