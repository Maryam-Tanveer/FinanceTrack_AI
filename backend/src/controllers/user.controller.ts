import type { RouteHandler } from '@hono/zod-openapi';
import { presentMe, presentSettings } from '../presenters/user.presenter';
import type { getMeRoute, updateSettingsRoute } from '../routes/user.routes';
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
