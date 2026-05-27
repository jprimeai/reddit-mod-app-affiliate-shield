import { context, reddit } from '@devvit/web/server';
import type { T1, T3 } from '@devvit/shared-types/tid.js';
import type {
  AffiliateMatch,
  AffiliateShieldSettings,
  ModerationAction,
} from '../../shared/affiliate.js';
import { buildReportReason, formatCleanLinksMessage } from '../../shared/detectAffiliateLinks.js';
import { coerceHumanInTheLoopAction } from '../../shared/compliancePresets.js';

type ModeratableContent = Parameters<typeof reddit.report>[0];

const formatMatchPreview = (matches: AffiliateMatch[]): string =>
  matches
    .slice(0, 3)
    .map((match) => match.url)
    .join(', ');

export const formatAffiliateSummary = (
  matches: AffiliateMatch[],
  actionTaken?: string
): string => {
  if (matches.length === 0) {
    return 'No affiliate links found.';
  }

  const preview = formatMatchPreview(matches);
  const linkLabel = matches.length === 1 ? 'link' : 'links';
  const base = `Found ${matches.length} affiliate ${linkLabel}: ${preview}`;

  if (!actionTaken) {
    return base;
  }

  return `${base}. Content ${actionTaken}.`;
};

const postWarningComment = async (
  targetId: T1 | T3,
  config: AffiliateShieldSettings,
  matches: AffiliateMatch[]
): Promise<void> => {
  const preview = formatMatchPreview(matches);
  const cleanLinks = config.cleanLinkMode ? formatCleanLinksMessage(matches) : '';
  const body =
    (config.customRemovalComment.trim() ||
      `Affiliate link detected (${preview}). Please repost without affiliate tracking.`) +
    cleanLinks;

  const comment = await reddit.submitComment({
    id: targetId,
    text: body,
  });

  if (config.distinguishRemovalComment) {
    await comment.distinguish(config.stickyRemovalComment);
  }
};

const notifyModerators = async (
  config: AffiliateShieldSettings,
  matches: AffiliateMatch[],
  contentLabel: string,
  authorName?: string
): Promise<void> => {
  if (!config.notifyModMail) {
    return;
  }

  const preview = matches
    .map((match) => `- ${match.url} (${match.reason}, ${match.confidence})`)
    .join('\n');

  await reddit.modMail.createModNotification({
    subredditId: context.subredditId,
    subject: `Affiliate Shield: match in ${contentLabel}`,
    bodyMarkdown: [
      `Affiliate Shield detected affiliate links.`,
      '',
      `**Content:** ${contentLabel}`,
      authorName ? `**Author:** u/${authorName}` : undefined,
      '',
      '**Matches:**',
      preview,
    ]
      .filter(Boolean)
      .join('\n'),
  });
};

export const resolveActionWithStrikes = (
  baseAction: ModerationAction,
  strikes: number,
  config: AffiliateShieldSettings
): ModerationAction => {
  const action = coerceHumanInTheLoopAction(baseAction, config.humanInTheLoop);

  if (!config.strikeEscalationEnabled || action === 'none') {
    return action;
  }

  if (strikes >= config.strikeThreshold) {
    return coerceHumanInTheLoopAction('remove', config.humanInTheLoop);
  }

  if (strikes >= Math.max(1, config.strikeThreshold - 1)) {
    return 'report';
  }

  return 'warn';
};

export const applyModerationAction = async (
  thing: ModeratableContent,
  action: ModerationAction,
  config: AffiliateShieldSettings,
  matches: AffiliateMatch[],
  meta: {
    contentLabel: string;
    authorName?: string | undefined;
    contentId: T1 | T3;
    postId?: T3 | undefined;
  }
): Promise<string | undefined> => {
  const reportReason = buildReportReason(matches, config.customReportReason);

  switch (action) {
    case 'remove':
      await thing.remove(false);
      if (config.postRemovalComment) {
        await postWarningComment(meta.contentId, config, matches);
      }
      await notifyModerators(config, matches, meta.contentLabel, meta.authorName);
      return 'removed';
    case 'spam':
      await thing.remove(true);
      await notifyModerators(config, matches, meta.contentLabel, meta.authorName);
      return 'marked as spam';
    case 'report':
      await reddit.report(thing, { reason: reportReason });
      await notifyModerators(config, matches, meta.contentLabel, meta.authorName);
      return 'reported to moderators';
    case 'lock':
      await thing.lock();
      await notifyModerators(config, matches, meta.contentLabel, meta.authorName);
      return 'locked';
    case 'warn':
      await postWarningComment(meta.contentId, config, matches);
      return 'warned via comment';
    case 'none':
      return undefined;
  }
};
