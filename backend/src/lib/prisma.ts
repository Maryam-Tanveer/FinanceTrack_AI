import { PrismaNeon } from '@prisma/adapter-neon';
import { PrismaClient } from '#prisma';
import { AppError } from '../errors/app.error';

export type Db = PrismaClient;

/**
 * Prisma Client over Neon's serverless driver (WebSocket pool), which supports
 * interactive `$transaction`s. Works on Cloudflare Workers and Node 22+ alike.
 */
export const createPrismaClient = (connectionString: string | undefined): Db => {
  if (!connectionString) {
    throw new AppError('DATABASE_NOT_CONFIGURED', 'DATABASE_URL is not set.', 500);
  }
  return new PrismaClient({ adapter: new PrismaNeon({ connectionString }) });
};
