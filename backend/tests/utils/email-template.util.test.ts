import { describe, expect, it } from 'vitest';
import { resetPasswordEmail, verificationEmail } from '../../src/services/email.service';
import { renderEmail } from '../../src/utils/email-template.util';

describe('renderEmail', () => {
  it('escapes user-provided text in the HTML', () => {
    const { html, text } = renderEmail({
      preview: 'Hi',
      heading: 'Hello',
      paragraphs: ['Hi <script>alert(1)</script> & co'],
    });
    expect(html).not.toContain('<script>');
    expect(html).toContain('&#60;script&#62;');
    expect(text).toContain('Hi <script>alert(1)</script> & co');
  });

  it('includes the action as a button and as a plain link', () => {
    const { html, text } = renderEmail({
      preview: 'p',
      heading: 'h',
      paragraphs: [],
      action: { label: 'Confirm email', url: 'https://example.com/verify?token=a&b=1' },
    });
    expect(html).toContain('href="https://example.com/verify?token=a&#38;b=1"');
    expect(text).toContain('Confirm email: https://example.com/verify?token=a&b=1');
  });
});

describe('auth emails', () => {
  it('builds the verification email', () => {
    const email = verificationEmail('sara@example.com', 'Sara', 'https://api.example.com/verify');
    expect(email).toMatchObject({ to: 'sara@example.com', subject: 'Confirm your email for FinTrack AI' });
    expect(email.text).toContain('Hi Sara,');
    expect(email.html).toContain('https://api.example.com/verify');
  });

  it('builds the password reset email', () => {
    const email = resetPasswordEmail('sara@example.com', 'Sara', 'https://api.example.com/reset');
    expect(email.subject).toBe('Reset your FinTrack AI password');
    expect(email.text).toContain('one hour');
  });
});
