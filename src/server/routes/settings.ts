import { Hono } from 'hono';
import type {
  SettingsValidationRequest,
  SettingsValidationResponse,
} from '@devvit/web/shared';
import { parseDomainList, parseUsernameList } from '../../shared/domains.js';

export const settingsRoutes = new Hono();

const validateDomainList = (value: unknown): string | undefined => {
  if (typeof value !== 'string') {
    return undefined;
  }

  const domains = parseDomainList(value);
  for (const domain of domains) {
    if (domain.includes(' ') || !domain.includes('.')) {
      return `Invalid domain: ${domain}`;
    }
  }

  return undefined;
};

settingsRoutes.post('/validate-domains', async (c) => {
  const { value } = await c.req.json<SettingsValidationRequest<string>>();
  const error = validateDomainList(value);
  if (error) {
    return c.json<SettingsValidationResponse>({ success: false, error }, 200);
  }
  return c.json<SettingsValidationResponse>({ success: true }, 200);
});

settingsRoutes.post('/validate-users', async (c) => {
  const { value } = await c.req.json<SettingsValidationRequest<string>>();
  if (typeof value !== 'string') {
    return c.json<SettingsValidationResponse>({ success: true }, 200);
  }

  for (const user of parseUsernameList(value)) {
    if (!/^[a-z0-9_-]+$/i.test(user)) {
      return c.json<SettingsValidationResponse>(
        {
          success: false,
          error: `Invalid username: ${user}`,
        },
        200
      );
    }
  }

  return c.json<SettingsValidationResponse>({ success: true }, 200);
});

settingsRoutes.post('/validate-threshold', async (c) => {
  const { value } = await c.req.json<SettingsValidationRequest<number>>();

  if (typeof value !== 'number' || value < 1 || value > 20) {
    return c.json<SettingsValidationResponse>(
      {
        success: false,
        error: 'Strike threshold must be between 1 and 20.',
      },
      200
    );
  }

  return c.json<SettingsValidationResponse>({ success: true }, 200);
});

settingsRoutes.post('/validate-bulk-hours', async (c) => {
  const { value } = await c.req.json<SettingsValidationRequest<number>>();

  if (typeof value !== 'number' || value < 1 || value > 168) {
    return c.json<SettingsValidationResponse>(
      {
        success: false,
        error: 'Bulk scan hours must be between 1 and 168.',
      },
      200
    );
  }

  return c.json<SettingsValidationResponse>({ success: true }, 200);
});
