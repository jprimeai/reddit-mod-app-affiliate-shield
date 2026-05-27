export type AffiliateNetwork =
  | 'amazon'
  | 'ebay'
  | 'affiliate_networks'
  | 'shorteners'
  | 'tracking_params';

export const AFFILIATE_NETWORKS: AffiliateNetwork[] = [
  'amazon',
  'ebay',
  'affiliate_networks',
  'shorteners',
  'tracking_params',
];

export const SHORTENER_DOMAINS = [
  'bit.ly',
  'amzn.to',
  't.co',
  'tinyurl.com',
  'ow.ly',
  'buff.ly',
  'geni.us',
  'sovrn.co',
];

export const NETWORK_DOMAINS: Record<AffiliateNetwork, readonly string[]> = {
  amazon: [],
  ebay: ['ebay.com', 'epn.io'],
  affiliate_networks: [
    'shareasale.com',
    'impactradius.com',
    'impact.com',
    'awin1.com',
    'clickbank.net',
    'go2cloud.org',
    'anrdoezrs.net',
    'jdoqocy.com',
    'dpbolvw.net',
    'tkqlhce.com',
    'geni.us',
    'rstyle.me',
    'shopstyle.it',
    'skimresources.com',
    'redirect.viglink.com',
    'prf.hn',
  ],
  shorteners: SHORTENER_DOMAINS,
  tracking_params: [],
};

export const parseEnabledNetworks = (value: unknown): AffiliateNetwork[] => {
  if (!Array.isArray(value)) {
    return [...AFFILIATE_NETWORKS];
  }

  return value.filter(
    (entry): entry is AffiliateNetwork =>
      typeof entry === 'string' &&
      AFFILIATE_NETWORKS.includes(entry as AffiliateNetwork)
  );
};
