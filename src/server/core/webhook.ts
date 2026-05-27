import type { ScanLogEntry } from '../../shared/affiliate.js';

export const postWebhookNotification = async (
  webhookUrl: string,
  entry: ScanLogEntry
): Promise<void> => {
  if (!webhookUrl.trim()) {
    return;
  }

  try {
    await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: `Affiliate Shield match in r/subreddit`,
        content: entry.contentId,
        author: entry.authorName,
        matches: entry.matches.map((match) => ({
          url: match.url,
          reason: match.reason,
          confidence: match.confidence,
        })),
        action: entry.actionTaken,
        source: entry.source,
      }),
    });
  } catch (error) {
    console.warn('Webhook notification failed', error);
  }
};
