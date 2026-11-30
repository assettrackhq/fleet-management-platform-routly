import { describe, expect, it } from 'vitest';
import { readEmailConfig } from '../email/config.js';

describe('email configuration', () => {
  it('is off until a host and sender are given', () => {
    expect(readEmailConfig({})).toBeNull();
    expect(readEmailConfig({ SMTP_HOST: 'smtp.example.com' })).toBeNull();
  });

  it('takes the sender from SMTP_USER when SMTP_FROM is not set', () => {
    const parsed = readEmailConfig({ SMTP_HOST: 'smtp.example.com', SMTP_USER: 'bot@example.com' });
    expect(parsed?.from).toBe('bot@example.com');
  });

  it('assumes implicit TLS on port 465', () => {
    const parsed = readEmailConfig({
      SMTP_HOST: 'smtp.example.com',
      SMTP_FROM: 'a@b.c',
      SMTP_PORT: '465',
    });
    expect(parsed?.secure).toBe(true);
  });

  it('defaults to submission on 587 without implicit TLS', () => {
    const parsed = readEmailConfig({ SMTP_HOST: 'smtp.example.com', SMTP_FROM: 'a@b.c' });
    expect(parsed?.port).toBe(587);
    expect(parsed?.secure).toBe(false);
  });

  it('trims a trailing slash off the app URL used in links', () => {
    const parsed = readEmailConfig({
      SMTP_HOST: 'smtp.example.com',
      SMTP_FROM: 'a@b.c',
      BETTER_AUTH_URL: 'https://fms.example.com/',
    });
    expect(parsed?.appUrl).toBe('https://fms.example.com');
  });
});
