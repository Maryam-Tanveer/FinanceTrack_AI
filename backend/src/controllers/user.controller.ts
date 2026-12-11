import type { Context } from 'hono';
import { getUserProfile } from '../services/user.service';
import type { AuthedEnv } from '../types/app.types';

export const getMe = async (c: Context<AuthedEnv>) => {
  const profile = await getUserProfile(c.get('db'), c.get('user').id);
  return c.json({ data: profile });
};
