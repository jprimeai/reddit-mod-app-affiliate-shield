import type {
  AffiliateMatch,
  AffiliateScanResult,
  DetectionSensitivity,
} from './affiliate.js';
import { GLOBAL_AFFILIATE_BLOCKLIST } from './globalBlocklist.js';
import {
  AFFILIATE_NETWORKS,
  NETWORK_DOMAINS,
  SHORTENER_DOMAINS,
  type AffiliateNetwork,
} from './networks.js';
import { sanitizeAffiliateUrl } from './sanitizeUrl.js';
import { matchesListedDomain, parseDomainList } from './domains.js';

export type DetectionConfig = {
  customAffiliateDomains?: string;
  allowedDomains?: string;
  sensitivity?: DetectionSensitivity;
  enabledNetworks?: AffiliateNetwork[];
};

const URL_PATTERN = /https?:\/\/[^\s<>()"'[\]]+/gi;
const MARKDOWN_LINK_PATTERN = /\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)/gi;
const BARE_DOMAIN_PATTERN =
  /(?:^|\s)((?:https?:\/\/)?(?:[a-z0-9-]+\.)*(?:amazon\.(?:com|co\.uk|de|fr|ca)|ebay\.com|amzn\.to|walmart\.com|target\.com)[^\s<>()"']*)/gi;
const OBFUSCATED_DOT_PATTERN =
  /\b([a-z0-9-]+)\s*(?:\[dot\]|\(dot\)|\s+dot\s+)\s*([a-z]{2,}(?:\s*(?:\[dot\]|\(dot\)|\s+dot\s+)\s*[a-z]{2,})*)\b/gi;

const AFFILIATE_QUERY_PARAMS_STRICT = new Set([
  'tag', 'ref', 'affiliate', 'aff', 'aff_id', 'affiliate_id', 'partner',
  'zanpid', 'campid', 'customid', 'mkevt', 'mkcid', 'ascsubtag', 'linkcode',
  'linkid', 'creative', 'subid', 'sub_id', 'clickid', 'irclickid', 'sscid',
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term',
  'gclid', 'fbclid',
]);

const AFFILIATE_QUERY_PARAMS_STANDARD = new Set([
  'tag', 'ref', 'affiliate', 'aff', 'aff_id', 'affiliate_id', 'partner',
  'zanpid', 'campid', 'customid', 'mkevt', 'mkcid', 'ascsubtag', 'linkcode',
  'linkid', 'creative', 'subid', 'sub_id', 'clickid', 'irclickid', 'sscid',
  'utm_medium',
]);

const AMAZON_HOST_PATTERN =
  /(^|\.)amazon\.(com|co\.uk|de|fr|ca|co\.jp|in|com\.au|com\.mx|it|es|nl|se|pl|com\.br|ae|sa|sg|com\.tr)$/i;

const stripTrailingPunctuation = (url: string): string =>
  url.replace(/[\]),.;!?>'"}]+$/g, '');

const stripLeadingPunctuation = (url: string): string =>
  url.replace(/^[[<"']+/, '');

const normalizeCandidateUrl = (rawUrl: string): string => {
  const trimmed = stripLeadingPunctuation(stripTrailingPunctuation(rawUrl.trim()));
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
};

export const expandObfuscatedText = (text: string): string => {
  let expanded = text;
  expanded = expanded.replace(OBFUSCATED_DOT_PATTERN, (_match, left, right) => {
    const domain = `${left}.${String(right).replace(/\s*(?:\[dot\]|\(dot\)|\s+dot\s+)\s*/gi, '.')}`;
    return ` ${domain} `;
  });
  expanded = expanded.replace(/\b(hxxps?:\/\/)/gi, 'https://');
  expanded = expanded.replace(/\b(hxxp:\/\/)/gi, 'http://');
  return expanded;
};

const stripHtml = (html: string): string =>
  html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

export const prepareScanText = (...parts: (string | undefined)[]): string =>
  expandObfuscatedText(
    parts
      .filter(Boolean)
      .map((part) => (part?.includes('<') ? stripHtml(part) : part))
      .join('\n')
  );

const getQueryParamsForSensitivity = (
  sensitivity: DetectionSensitivity
): Set<string> => {
  if (sensitivity === 'strict') {
    return AFFILIATE_QUERY_PARAMS_STRICT;
  }
  if (sensitivity === 'networks_only') {
    return new Set<string>();
  }
  return AFFILIATE_QUERY_PARAMS_STANDARD;
};

const hasAffiliatePathSegment = (pathname: string): boolean =>
  pathname
    .toLowerCase()
    .split('/')
    .some((segment) => segment === 'affiliate' || segment === 'affiliates');

const inspectUrl = (
  rawUrl: string,
  blockDomains: readonly string[],
  allowedDomains: readonly string[],
  sensitivity: DetectionSensitivity,
  enabledNetworks: readonly AffiliateNetwork[]
): AffiliateMatch | undefined => {
  let parsed: URL;
  try {
    parsed = new URL(normalizeCandidateUrl(rawUrl));
  } catch {
    return undefined;
  }

  const hostname = parsed.hostname.toLowerCase();
  if (matchesListedDomain(hostname, allowedDomains)) {
    return undefined;
  }

  const cleanedUrl = sanitizeAffiliateUrl(parsed.toString());

  if (
    enabledNetworks.includes('affiliate_networks') &&
    matchesListedDomain(hostname, blockDomains)
  ) {
    return {
      url: parsed.toString(),
      reason: `Known affiliate domain (${hostname})`,
      confidence: 'high',
      network: 'affiliate_networks',
      cleanedUrl,
    };
  }

  if (
    enabledNetworks.includes('shorteners') &&
    matchesListedDomain(hostname, SHORTENER_DOMAINS)
  ) {
    return {
      url: parsed.toString(),
      reason: `URL shortener often used for affiliate links (${hostname})`,
      confidence: 'medium',
      network: 'shorteners',
      cleanedUrl,
    };
  }

  if (
    enabledNetworks.includes('amazon') &&
    AMAZON_HOST_PATTERN.test(hostname) &&
    parsed.searchParams.has('tag')
  ) {
    return {
      url: parsed.toString(),
      reason: 'Amazon affiliate tag parameter',
      confidence: 'high',
      network: 'amazon',
      cleanedUrl,
    };
  }

  if (
    enabledNetworks.includes('ebay') &&
    matchesListedDomain(hostname, NETWORK_DOMAINS.ebay)
  ) {
    const ebayParams = ['campid', 'customid', 'mkevt', 'mkcid'];
    if (ebayParams.some((param) => parsed.searchParams.has(param))) {
      return {
        url: parsed.toString(),
        reason: 'eBay affiliate parameters',
        confidence: 'high',
        network: 'ebay',
        cleanedUrl,
      };
    }
  }

  if (enabledNetworks.includes('tracking_params')) {
    const queryParams = getQueryParamsForSensitivity(sensitivity);
    for (const [key] of parsed.searchParams.entries()) {
      const normalizedKey = key.toLowerCase();
      if (!queryParams.has(normalizedKey)) {
        continue;
      }
      const value = parsed.searchParams.get(key);
      if (normalizedKey === 'utm_medium' && value?.toLowerCase() !== 'affiliate') {
        continue;
      }
      return {
        url: parsed.toString(),
        reason: `Affiliate query parameter (${key})`,
        confidence: sensitivity === 'strict' ? 'medium' : 'low',
        network: 'tracking_params',
        cleanedUrl,
      };
    }
  }

  if (
    sensitivity !== 'networks_only' &&
    hasAffiliatePathSegment(parsed.pathname)
  ) {
    return {
      url: parsed.toString(),
      reason: 'Affiliate path segment',
      confidence: 'medium',
      network: 'affiliate_networks',
      cleanedUrl,
    };
  }

  return undefined;
};

const canonicalUrlKey = (rawUrl: string): string | undefined => {
  try {
    const parsed = new URL(normalizeCandidateUrl(rawUrl));
    return `${parsed.hostname.toLowerCase()}${parsed.pathname}${parsed.search}`;
  } catch {
    return undefined;
  }
};

export const dedupeAffiliateMatches = <T extends { url: string }>(
  matches: readonly T[]
): T[] => {
  const seen = new Set<string>();
  const result: T[] = [];

  for (const match of matches) {
    const key = canonicalUrlKey(match.url) ?? match.url;
    if (!seen.has(key)) {
      seen.add(key);
      result.push(match);
    }
  }

  return result;
};

export const extractUrls = (text: string): string[] => {
  const urls = new Set<string>();

  for (const match of text.matchAll(URL_PATTERN)) {
    urls.add(stripTrailingPunctuation(match[0]));
  }

  for (const match of text.matchAll(MARKDOWN_LINK_PATTERN)) {
    const markdownUrl = match[2];
    if (markdownUrl) {
      urls.add(stripTrailingPunctuation(markdownUrl));
    }
  }

  for (const match of text.matchAll(BARE_DOMAIN_PATTERN)) {
    const bareUrl = match[1];
    if (bareUrl) {
      urls.add(stripTrailingPunctuation(bareUrl));
    }
  }

  return [...urls];
};

export const detectAffiliateLinks = (
  text: string,
  config: DetectionConfig = {}
): AffiliateScanResult => {
  const prepared = expandObfuscatedText(text);
  const blockDomains = [
    ...GLOBAL_AFFILIATE_BLOCKLIST,
    ...parseDomainList(config.customAffiliateDomains ?? ''),
  ];
  const allowedDomains = parseDomainList(config.allowedDomains ?? '');
  const sensitivity = config.sensitivity ?? 'standard';
  const enabledNetworks =
    config.enabledNetworks && config.enabledNetworks.length > 0
      ? config.enabledNetworks
      : AFFILIATE_NETWORKS;
  const matches: AffiliateMatch[] = [];
  const seen = new Set<string>();

  for (const url of extractUrls(prepared)) {
    const match = inspectUrl(
      url,
      blockDomains,
      allowedDomains,
      sensitivity,
      enabledNetworks
    );
    if (match) {
      const key = canonicalUrlKey(match.url) ?? match.url;
      if (!seen.has(key)) {
        seen.add(key);
        matches.push(match);
      }
    }
  }

  const trimmed = prepared.trim();
  const lines = trimmed.split('\n').map((line) => line.trim()).filter(Boolean);
  const isLinkOnlyPost =
    lines.length <= 2 &&
    matches.length > 0 &&
    lines.every((line) => /^https?:\/\//i.test(line) || line.length === 0);

  return {
    hasAffiliateLinks: matches.length > 0,
    matches,
    isLinkOnlyPost,
  };
};

export const buildReportReason = (
  matches: AffiliateMatch[],
  customReason: string
): string => {
  if (customReason.trim()) {
    return customReason.trim();
  }

  const reasons = [...new Set(matches.map((match) => match.reason))];
  return `Affiliate Shield: ${reasons.slice(0, 3).join('; ')}`;
};

export const formatCleanLinksMessage = (matches: AffiliateMatch[]): string => {
  const cleaned = matches
    .map((match) => match.cleanedUrl)
    .filter((url): url is string => Boolean(url));
  if (cleaned.length === 0) {
    return '';
  }
  return `\n\nClean links:\n${cleaned.map((url) => `- ${url}`).join('\n')}`;
};
