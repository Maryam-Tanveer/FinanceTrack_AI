import type { RouteHandler } from '@hono/zod-openapi';
import { presentMe, presentSettings } from '../presenters/user.presenter';
import type { exportDataRoute, getMeRoute, updateSettingsRoute } from '../routes/user.routes';
import { buildDataExport } from '../services/data-export.service';
import { getUserProfile, updateSettings } from '../services/user.service';
import type { AuthedEnv } from '../types/app.types';

export const getMeHandler: RouteHandler<typeof getMeRoute, AuthedEnv> = async (c) => {
  const profile = await getUserProfile(c.get('db'), c.get('user').id);
  return c.json({ data: presentMe(profile) }, 200);
};

export const updateSettingsHandler: RouteHandler<typeof updateSettingsRoute, AuthedEnv> = async (c) => {
  const settings = await updateSettings(c.get('db'), c.get('user').id, c.req.valid('json'));
  return c.json({ data: presentSettings(settings) }, 200);
};

export const exportDataHandler: RouteHandler<typeof exportDataRoute, AuthedEnv> = async (c) => {
  const data = await buildDataExport(c.get('db'), c.get('user').id);
  const day = data.exportedAt.slice(0, 10);
  return c.json(data, 200, {
    'content-disposition': `attachment; filename="fintrack-backup-${day}.json"`,
    'cache-control': 'no-store',
  });
};
