import { describe, expect, it } from 'vitest';
import { getPublicConfig } from '../../src/services/config.service';
import type { AppBindings } from '../../src/types/app.types';

const env = (overrides: Partial<AppBindings>) => ({ ...overrides }) as AppBindings;

describe('getPublicConfig', () => {
  it('reports nothing configured on a bare deployment', () => {
    expect(getPublicConfig(env({}))).toEqual({
      googleSignIn: false,
      emailVerificationRequired: false,
      telegramBot: null,
      ai: false,
    });
  });

  it('needs both Google credentials and the full Telegram setup', () => {
    expect(getPublicConfig(env({ GOOGLE_CLIENT_ID: 'id' })).googleSignIn).toBe(false);
    expect(getPublicConfig(env({ TELEGRAM_BOT_USERNAME: 'Bot' })).telegramBot).toBeNull();
    const full = getPublicConfig(
      env({
        ENVIRONMENT: 'production',
        GOOGLE_CLIENT_ID: 'id',
        GOOGLE_CLIENT_SECRET: 'secret',
        TELEGRAM_BOT_TOKEN: 't',
        TELEGRAM_BOT_USERNAME: 'Bot',
        TELEGRAM_WEBHOOK_SECRET: 's',
      }),
    );
    expect(full).toEqual({
      googleSignIn: true,
      emailVerificationRequired: true,
      telegramBot: 'Bot',
      ai: false,
    });
  });
});
