import { context, reddit } from '@devvit/web/server';
import type { T1, T3 } from '@devvit/shared-types/tid.js';
import {
  confidenceMeetsThreshold,
  type AffiliateScanResult,
  type AffiliateShieldSettings,
  type ContentType,
  type ModerationAction,
  type ScanLogEntry,
} from '../../shared/affiliate.js';
import { coerceHumanInTheLoopAction } from '../../shared/compliancePresets.js';
import {
  detectAffiliateLinks,
  prepareScanText,
} from '../../shared/detectAffiliateLinks.js';
import { recordScanLog } from './auditLog.js';
import { markActioned, wasRecentlyActioned } from './dedup.js';
import {
  getSkipReason,
  getThresholdSkipReason,
  type AuthorContext,
} from './eligibility.js';
import {
  applyModerationAction,
  formatAffiliateSummary,
  resolveActionWithStrikes,
} from './moderation.js';
import { enqueueRetry } from './retryQueue.js';
import { resolveShortUrlsInText } from './resolveUrls.js';
import { getAffiliateShieldSettings } from './settings.js';
import { incrementStrike } from './strikes.js';
import {
  getTemporaryAllowedDomains,
  mergeAllowedDomains,
} from './tempWhitelist.js';
import { postWebhookNotification } from './webhook.js';

export type ContentModerationResult = AffiliateScanResult & {
  actionTaken?: string;
  summary: string;
  skippedReason?: string;
};

type ScanInput = {
  contentType: ContentType;
  contentId: T1 | T3;
  text: string;
  enforce: boolean;
  source: string;
  author?: AuthorContext | undefined;
  postId?: T3 | undefined;
};

type ModeratableContent = Parameters<typeof reddit.report>[0];

const getPostText = (post: {
  title: string;
  body?: string | undefined;
  bodyHtml?: string | undefined;
  url?: string | undefined;
  selftext?: string | undefined;
}): string =>
  prepareScanText(
    post.title,
    post.body ?? post.selftext,
    post.bodyHtml,
    post.url
  );

const resolveBaseAction = (
  config: AffiliateShieldSettings,
  contentType: ContentType,
  scan: AffiliateScanResult
): ModerationAction => {
  let action: ModerationAction;
  if (contentType === 'comment') {
    action = config.commentAction;
  } else if (scan.isLinkOnlyPost) {
    action = config.linkPostAction;
  } else {
    action = config.postAction;
  }

  return coerceHumanInTheLoopAction(action, config.humanInTheLoop);
};

const filterByConfidence = (
  scan: AffiliateScanResult,
  config: AffiliateShieldSettings
): AffiliateScanResult => {
  const matches = scan.matches.filter((match) =>
    confidenceMeetsThreshold(match.confidence, config.minConfidenceToAction)
  );

  return {
    ...scan,
    matches,
    hasAffiliateLinks: matches.length > 0,
  };
};

const buildLogEntry = (
  input: ScanInput,
  scan: AffiliateScanResult,
  actionTaken?: string,
  skippedReason?: string
): ScanLogEntry => ({
  id: `${input.contentId}:${Date.now()}`,
  timestamp: Date.now(),
  source: input.source,
  contentType: input.contentType,
  contentId: input.contentId,
  authorName: input.author?.authorName,
  matchCount: scan.matches.length,
  matches: scan.matches,
  actionTaken,
  skippedReason,
});

const scanText = async (
  text: string,
  config: AffiliateShieldSettings
): Promise<AffiliateScanResult> => {
  const resolvedText = await resolveShortUrlsInText(
    text,
    config.resolveShortUrls
  );
  const temporaryAllowed = await getTemporaryAllowedDomains();
  return detectAffiliateLinks(resolvedText, {
    customAffiliateDomains: config.customAffiliateDomains,
    allowedDomains: mergeAllowedDomains(config.allowedDomains, temporaryAllowed),
    sensitivity: config.sensitivity,
    enabledNetworks: config.enabledNetworks,
  });
};

const fetchThing = async (
  contentType: ContentType,
  contentId: T1 | T3
): Promise<ModeratableContent> => {
  if (contentType === 'comment') {
    return reddit.getCommentById(contentId as T1);
  }

  return reddit.getPostById(contentId as T3);
};

export const processAffiliateScan = async (
  input: ScanInput
): Promise<ContentModerationResult> => {
  const config = await getAffiliateShieldSettings();

  if (!config.enabled) {
    return {
      hasAffiliateLinks: false,
      matches: [],
      summary: 'Affiliate Shield is disabled.',
      skippedReason: 'disabled',
    };
  }

  const skipReason =
    (await getSkipReason(input.author ?? {}, config)) ??
    (await getThresholdSkipReason(input.author ?? {}, config));

  const rawScan = await scanText(input.text, config);
  const scan = filterByConfidence(rawScan, config);

  if (skipReason) {
    const result = {
      ...scan,
      summary: scan.hasAffiliateLinks
        ? `Found affiliate links but skipped (${skipReason}).`
        : 'No affiliate links found.',
      skippedReason: skipReason,
    };
    await recordScanLog(buildLogEntry(input, scan, undefined, skipReason));
    return result;
  }

  if (!scan.hasAffiliateLinks) {
    await recordScanLog(buildLogEntry(input, scan));
    return {
      ...scan,
      summary: formatAffiliateSummary(scan.matches),
    };
  }

  if (!input.enforce) {
    await recordScanLog(buildLogEntry(input, scan));
    return {
      ...scan,
      summary: formatAffiliateSummary(scan.matches),
    };
  }

  if (await wasRecentlyActioned(input.contentId)) {
    const summary = `${formatAffiliateSummary(scan.matches)} Already actioned recently.`;
    await recordScanLog(
      buildLogEntry(input, scan, undefined, 'recently actioned')
    );
    return {
      ...scan,
      summary,
      skippedReason: 'recently actioned',
    };
  }

  let action = resolveBaseAction(config, input.contentType, scan);

  if (input.author?.authorName) {
    const strikes = await incrementStrike(
      input.author.authorName,
      config.strikeDecayDays
    );
    action = resolveActionWithStrikes(action, strikes, config);
  }

  if (action === 'none') {
    await recordScanLog(buildLogEntry(input, scan));
    return {
      ...scan,
      summary: formatAffiliateSummary(scan.matches),
    };
  }

  const thing = await fetchThing(input.contentType, input.contentId);
  const postId =
    input.postId ??
    (input.contentType === 'post'
      ? (input.contentId as T3)
      : (await reddit.getCommentById(input.contentId as T1)).postId);

  let actionTaken: string | undefined;
  try {
    actionTaken = await applyModerationAction(
      thing,
      action,
      config,
      scan.matches,
      {
        contentLabel: `${input.contentType} ${input.contentId}`,
        authorName: input.author?.authorName,
        contentId: input.contentId,
        postId,
      }
    );
  } catch (error) {
    console.error('Moderation action failed, queueing retry', error);
    await enqueueRetry({
      contentType: input.contentType,
      contentId: input.contentId,
      action,
      matches: scan.matches,
      authorName: input.author?.authorName,
      postId,
    });
    actionTaken = 'queued for retry';
  }

  await markActioned(input.contentId, config.dedupWindowMinutes);
  const logEntry = buildLogEntry(input, scan, actionTaken);
  await recordScanLog(logEntry);
  if (config.webhookUrl) {
    await postWebhookNotification(config.webhookUrl, logEntry);
  }

  return {
    ...scan,
    actionTaken,
    summary: formatAffiliateSummary(scan.matches, actionTaken),
  };
};

export const scanPostById = async (
  postId: T3,
  options: { enforce: boolean; source?: string }
): Promise<ContentModerationResult> => {
  const post = await reddit.getPostById(postId);
  return processAffiliateScan({
    contentType: 'post',
    contentId: postId,
    text: getPostText(post),
    enforce: options.enforce,
    source: options.source ?? 'manual-post-scan',
    author: { authorName: post.authorName },
    postId,
  });
};

export const scanCommentById = async (
  commentId: T1,
  options: { enforce: boolean; source?: string }
): Promise<ContentModerationResult> => {
  const comment = await reddit.getCommentById(commentId);
  return processAffiliateScan({
    contentType: 'comment',
    contentId: commentId,
    text: prepareScanText(comment.body),
    enforce: options.enforce,
    source: options.source ?? 'manual-comment-scan',
    author: { authorName: comment.authorName },
    postId: comment.postId,
  });
};

export const scanPostText = async (
  text: string,
  postId: T3,
  options: {
    enforce: boolean;
    source?: string;
    author?: AuthorContext | undefined;
  }
): Promise<ContentModerationResult> =>
  processAffiliateScan({
    contentType: 'post',
    contentId: postId,
    text: prepareScanText(text),
    enforce: options.enforce,
    source: options.source ?? 'post-text-scan',
    author: options.author,
    postId,
  });

export const scanCommentText = async (
  text: string,
  commentId: T1,
  options: {
    enforce: boolean;
    source?: string;
    author?: AuthorContext | undefined;
    postId?: T3 | undefined;
  }
): Promise<ContentModerationResult> =>
  processAffiliateScan({
    contentType: 'comment',
    contentId: commentId,
    text: prepareScanText(text),
    enforce: options.enforce,
    source: options.source ?? 'comment-text-scan',
    author: options.author,
    postId: options.postId,
  });

export const scanRecentPosts = async (
  hours: number,
  enforce: boolean,
  pages = 1
): Promise<{ scanned: number; matched: number }> => {
  let scanned = 0;
  let matched = 0;
  const cutoff = Date.now() - hours * 60 * 60 * 1000;

  for (let page = 0; page < pages; page += 1) {
    const listing = reddit.getNewPosts({
      subredditName: context.subredditName,
      limit: 100,
      pageSize: 25,
    });

    for await (const post of listing) {
      if (post.createdAt.getTime() < cutoff) {
        return { scanned, matched };
      }

      scanned += 1;
      const result = await scanPostById(post.id, {
        enforce,
        source: 'scheduled-scan',
      });
      if (result.hasAffiliateLinks) {
        matched += 1;
      }
    }
  }

  return { scanned, matched };
};

export const scanPostThread = async (
  postId: T3,
  enforce: boolean,
  depth = 50
): Promise<{ scanned: number; matched: number }> => {
  const postResult = await scanPostById(postId, {
    enforce,
    source: 'thread-scan',
  });
  const commentResult = await scanAllCommentsOnPost(postId, enforce, depth);

  return {
    scanned: 1 + commentResult.scanned,
    matched:
      (postResult.hasAffiliateLinks ? 1 : 0) + commentResult.matched,
  };
};

export const scanAllCommentsOnPost = async (
  postId: T3,
  enforce: boolean,
  depth = 20
): Promise<{ scanned: number; matched: number }> => {
  const comments = await reddit.getComments({ postId, depth }).all();
  let matched = 0;

  for (const comment of comments) {
    const result = await scanCommentById(comment.id, {
      enforce,
      source: 'post-comment-scan',
    });
    if (result.hasAffiliateLinks) {
      matched += 1;
    }
  }

  return { scanned: comments.length, matched };
};

export const scanSelfCheck = async (
  text: string
): Promise<ContentModerationResult> => {
  const config = await getAffiliateShieldSettings();
  const scan = filterByConfidence(
    await scanText(text, config),
    config
  );

  return {
    ...scan,
    summary: scan.hasAffiliateLinks
      ? formatAffiliateSummary(scan.matches)
      : 'No affiliate links detected in your text.',
  };
};
