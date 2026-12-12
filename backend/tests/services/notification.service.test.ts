import { describe, expect, it } from 'vitest';
import { deliveryPlan } from '../../src/services/notification.service';

const recipient = {
  email: 'maryam@example.com',
  emailVerified: true,
  settings: { timezone: 'Asia/Karachi', currency: 'PKR', emailDigest: true, emailReminders: true },
  telegramLink: { chatId: '42' },
};
const options = { hasTelegram: true, verifiedEmailOnly: true };

describe('deliveryPlan', () => {
  it('sends reminders by email and Telegram, the summary by email only', () => {
    expect(deliveryPlan(recipient, 'reminder', options)).toEqual({ email: true, telegram: true });
    expect(deliveryPlan(recipient, 'digest', options)).toEqual({ email: true, telegram: false });
  });

  it('follows the email settings', () => {
    const settings = { ...recipient.settings, emailDigest: false, emailReminders: false };
    expect(deliveryPlan({ ...recipient, settings }, 'reminder', options)).toEqual({
      email: false,
      telegram: true,
    });
    expect(deliveryPlan({ ...recipient, settings }, 'digest', options)).toEqual({
      email: false,
      telegram: false,
    });
  });

  it('skips Telegram when it is not linked or the server has no bot', () => {
    expect(deliveryPlan({ ...recipient, telegramLink: null }, 'reminder', options).telegram).toBe(false);
    expect(deliveryPlan(recipient, 'reminder', { ...options, hasTelegram: false }).telegram).toBe(false);
  });

  it('mails only verified addresses where that is required', () => {
    const unverified = { ...recipient, emailVerified: false };
    expect(deliveryPlan(unverified, 'reminder', options).email).toBe(false);
    expect(deliveryPlan(unverified, 'reminder', { ...options, verifiedEmailOnly: false }).email).toBe(true);
  });
});
