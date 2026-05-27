import { context, reddit, redis } from '@devvit/web/server';
import type { T5 } from '@devvit/shared-types/tid.js';
import type { AffiliateShieldSettings } from '../../shared/affiliate.js';
import { parseUsernameList } from '../../shared/domains.js';

const modCacheKey = (subredditId: T5) =>
  `affiliate-shield:mods:${subredditId}`;

const approvedCacheKey = (subredditId: T5) =>
  `affiliate-shield:approved:${subredditId}`;

const cacheExpiration = () => new Date(Date.now() + 60 * 60_000);

const readCachedList = async (key: string): Promise<string[] | undefined> => {
  const cached = await redis.get(key);
  if (!cached) {
    return undefined;
  }

  try {
    const parsed: unknown = JSON.parse(cached);
    if (!Array.isArray(parsed)) {
      return undefined;
    }
    return parsed.filter((item): item is string => typeof item === 'string');
  } catch {
    return undefined;
  }
};

const getModeratorUsernames = async (
  subredditId: T5
): Promise<string[]> => {
  const cached = await readCachedList(modCacheKey(subredditId));
  if (cached) {
    return cached;
  }

  const subreddit = await reddit.getSubredditById(subredditId);
  if (!subreddit) {
    return [];
  }

  const moderators = await subreddit.getModerators().all();
  const names = moderators.map((mod) => mod.username.toLowerCase());
  await redis.set(modCacheKey(subredditId), JSON.stringify(names), {
    expiration: cacheExpiration(),
  });
  return names;
};

const getApprovedUsernames = async (
  subredditId: T5
): Promise<string[]> => {
  const cached = await readCachedList(approvedCacheKey(subredditId));
  if (cached) {
    return cached;
  }

  const subreddit = await reddit.getSubredditById(subredditId);
  if (!subreddit) {
    return [];
  }

  const approved = await subreddit.getApprovedUsers().all();
  const names = approved.map((user) => user.username.toLowerCase());
  await redis.set(approvedCacheKey(subredditId), JSON.stringify(names), {
    expiration: cacheExpiration(),
  });
  return names;
};

export type AuthorContext = {
  authorName?: string | undefined;
  authorKarma?: number | undefined;
};

export const getSkipReason = async (
  author: AuthorContext,
  config: AffiliateShieldSettings
): Promise<string | undefined> => {
  if (!author.authorName) {
    return undefined;
  }

  const authorName = author.authorName.toLowerCase();

  if (authorName === context.appSlug.toLowerCase()) {
    return 'app account';
  }

  if (parseUsernameList(config.allowedUsers).includes(authorName)) {
    return 'allowed user';
  }

  if (config.excludeModerators) {
    const moderators = await getModeratorUsernames(context.subredditId);
    if (moderators.includes(authorName)) {
      return 'moderator';
    }
  }

  if (config.excludeApprovedSubmitters) {
    const approved = await getApprovedUsernames(context.subredditId);
    if (approved.includes(authorName)) {
      return 'approved submitter';
    }
  }

  return undefined;
};

const resolveAuthorKarma = async (
  author: AuthorContext
): Promise<number | undefined> => {
  if (author.authorKarma !== undefined) {
    return author.authorKarma;
  }

  if (!author.authorName) {
    return undefined;
  }

  const user = await reddit.getUserByUsername(author.authorName);
  if (!user) {
    return undefined;
  }

  return user.linkKarma + user.commentKarma;
};

export const getThresholdSkipReason = async (
  author: AuthorContext,
  config: AffiliateShieldSettings
): Promise<string | undefined> => {
  if (!author.authorName) {
    return undefined;
  }

  if (config.minimumKarma > 0) {
    const karma = await resolveAuthorKarma(author);
    if (karma !== undefined && karma < config.minimumKarma) {
      return 'below minimum karma';
    }
  }

  if (config.minimumAccountAgeDays > 0) {
    const user = await reddit.getUserByUsername(author.authorName);
    if (user) {
      const ageDays =
        (Date.now() - user.createdAt.getTime()) / (1000 * 60 * 60 * 24);
      if (ageDays < config.minimumAccountAgeDays) {
        return 'below minimum account age';
      }
    }
  }

  return undefined;
};
