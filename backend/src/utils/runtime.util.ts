export type RuntimeName = 'cloudflare-workers' | 'node' | 'unknown';

export const detectRuntime = (): RuntimeName => {
  const userAgent = globalThis.navigator?.userAgent ?? '';
  if (userAgent === 'Cloudflare-Workers') return 'cloudflare-workers';
  if (typeof globalThis.process?.versions?.node === 'string') return 'node';
  return 'unknown';
};
