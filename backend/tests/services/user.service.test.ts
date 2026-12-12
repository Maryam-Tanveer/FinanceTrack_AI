import { describe, expect, it } from 'vitest';
import { settingsPatch } from '../../src/services/user.service';

const now = new Date('2026-12-12T10:00:00.000Z');

describe('settingsPatch', () => {
  it('passes plain settings through', () => {
    expect(settingsPatch({ currency: 'USD', accentColor: 'ocean' }, now)).toEqual({
      currency: 'USD',
      accentColor: 'ocean',
    });
  });

  it('turns onboardingCompleted into a timestamp, or clears it', () => {
    expect(settingsPatch({ onboardingCompleted: true }, now)).toEqual({ onboardingCompletedAt: now });
    expect(settingsPatch({ onboardingCompleted: false }, now)).toEqual({ onboardingCompletedAt: null });
  });

  it('normalizes a Raast ID, or clears it', () => {
    expect(settingsPatch({ raastId: '+92 300-1234567' }, now)).toEqual({ raastId: '03001234567' });
    expect(settingsPatch({ raastId: 'pk36 scbl 0000 0011 2345 6702' }, now)).toEqual({
      raastId: 'PK36SCBL0000001123456702',
    });
    expect(settingsPatch({ raastId: null }, now)).toEqual({ raastId: null });
  });
});
