import { extractUrls } from '../../shared/detectAffiliateLinks.js';
import { matchesListedDomain } from '../../shared/domains.js';

const SHORTENER_DOMAINS = [
  'bit.ly',
  'amzn.to',
  't.co',
  'tinyurl.com',
  'ow.ly',
  'buff.ly',
  'geni.us',
  'sovrn.co',
];

const isShortener = (url: string): boolean => {
  try {
    const hostname = new URL(url).hostname.toLowerCase();
    return matchesListedDomain(hostname, SHORTENER_DOMAINS);
  } catch {
    return false;
  }
};

export const resolveShortUrlsInText = async (
  text: string,
  enabled: boolean
): Promise<string> => {
  if (!enabled) {
    return text;
  }

  const urls = extractUrls(text);
  let resolvedText = text;

  for (const url of urls) {
    if (!isShortener(url)) {
      continue;
    }

    try {
      const response = await fetch(url, {
        method: 'GET',
        redirect: 'follow',
        headers: { 'User-Agent': 'AffiliateShield/1.0' },
      });
      if (response.url && response.url !== url) {
        resolvedText += `\n${response.url}`;
      }
    } catch (error) {
      console.warn('Failed to resolve short URL', url, error);
    }
  }

  return resolvedText;
};
