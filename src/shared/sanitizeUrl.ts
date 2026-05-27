const AFFILIATE_PARAMS = [
  'tag',
  'ref',
  'affiliate',
  'aff',
  'aff_id',
  'affiliate_id',
  'partner',
  'zanpid',
  'campid',
  'customid',
  'mkevt',
  'mkcid',
  'ascsubtag',
  'linkcode',
  'linkid',
  'creative',
  'subid',
  'sub_id',
  'clickid',
  'irclickid',
  'sscid',
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
  'gclid',
  'fbclid',
];

export const sanitizeAffiliateUrl = (rawUrl: string): string | undefined => {
  try {
    const parsed = new URL(rawUrl);
    for (const param of AFFILIATE_PARAMS) {
      parsed.searchParams.delete(param);
    }
    parsed.hash = '';
    return parsed.toString();
  } catch {
    return undefined;
  }
};

export const sanitizeAffiliateUrls = (urls: readonly string[]): string[] =>
  urls
    .map((url) => sanitizeAffiliateUrl(url))
    .filter((url): url is string => url !== undefined);
