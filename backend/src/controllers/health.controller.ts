import type { Context } from 'hono';
import type { AppEnv } from '../types/app.types';
import { detectRuntime } from '../utils/runtime.util';

export const getHealth = (c: Context<AppEnv>) =>
  c.json({
    status: 'ok',
    service: 'fintrack-backend',
    runtime: detectRuntime(),
    aiConfigured: Boolean(c.env.AI),
    timestamp: new Date().toISOString(),
  });
