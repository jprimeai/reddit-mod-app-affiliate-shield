import { redis } from '@devvit/web/server';

const TEMP_ALLOW_KEY = 'affiliate-shield:temp-allowed-domains';

export const whitelistDomainTemporary = async (
  domain: string,
  days: number
): Promise<void> => {
  const expiresAt = Date.now() + days * 86_400_000;
  await redis.hSet(TEMP_ALLOW_KEY, {
    [domain.toLowerCase()]: String(expiresAt),
  });
};

export const getTemporaryAllowedDomains = async (): Promise<string[]> => {
  const entries = await redis.hGetAll(TEMP_ALLOW_KEY);
  const now = Date.now();
  const active: string[] = [];

  for (const [domain, expiresAtRaw] of Object.entries(entries)) {
    const expiresAt = Number.parseInt(expiresAtRaw, 10);
    if (Number.isFinite(expiresAt) && expiresAt > now) {
      active.push(domain);
    }
  }

  return active;
};

export const mergeAllowedDomains = (
  configured: string,
  temporary: readonly string[]
): string => {
  const domains = [
    ...configured.split(',').map((entry) => entry.trim()).filter(Boolean),
    ...temporary,
  ];
  return [...new Set(domains.map((domain) => domain.toLowerCase()))].join(',');
};
