export const parseDomainList = (value: string): string[] =>
  value
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);

export const parseUsernameList = (value: string): string[] =>
  value
    .split(',')
    .map((entry) => entry.trim().replace(/^u\//i, '').toLowerCase())
    .filter(Boolean);

export const matchesListedDomain = (
  hostname: string,
  domains: readonly string[]
): boolean =>
  domains.some(
    (domain) => hostname === domain || hostname.endsWith(`.${domain}`)
  );
