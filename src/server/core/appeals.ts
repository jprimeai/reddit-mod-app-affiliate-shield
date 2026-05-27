import { reddit } from '@devvit/web/server';
import type { T1, T3 } from '@devvit/shared-types/tid.js';
import { clearStrikes } from './strikes.js';
import { whitelistDomainTemporary } from './tempWhitelist.js';

const extractDomain = (url: string): string | undefined => {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return undefined;
  }
};

export const approveContent = async (contentId: T1 | T3): Promise<void> => {
  if (contentId.startsWith('t3_')) {
    const post = await reddit.getPostById(contentId as T3);
    await post.approve();
    return;
  }

  const comment = await reddit.getCommentById(contentId as T1);
  await comment.approve();
};

export const appealAndWhitelist = async (
  contentId: T1 | T3,
  matchedUrls: readonly string[],
  authorName?: string
): Promise<string> => {
  await approveContent(contentId);

  const domain = matchedUrls
    .map((url) => extractDomain(url))
    .find((value): value is string => Boolean(value));

  if (domain) {
    await whitelistDomainTemporary(domain, 30);
  }

  if (authorName) {
    await clearStrikes(authorName);
  }

  return domain
    ? `Approved content and whitelisted ${domain} for 30 days.`
    : 'Approved content and cleared strikes.';
};

export const clearUserStrikes = async (
  authorName: string
): Promise<string> => {
  await clearStrikes(authorName);
  return `Cleared strikes for u/${authorName}.`;
};
