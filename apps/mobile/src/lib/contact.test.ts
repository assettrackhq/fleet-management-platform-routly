import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Reaching a driver, without a phone.
 *
 * `contact.ts` hands URLs to the system dialler, messenger and mail client —
 * none of which exist in this runner — so the native module is a stub. What
 * is asserted is the contract: which URL each helper builds, and that a
 * device with no such application stays silent rather than throwing into a
 * screen.
 */

const stubs = vi.hoisted(() => ({ openURL: vi.fn() }));

vi.mock('react-native', () => ({
  Linking: { openURL: stubs.openURL },
  Platform: { OS: 'ios' },
}));

describe('on native', () => {
  beforeEach(() => {
    stubs.openURL.mockReset();
    stubs.openURL.mockResolvedValue(undefined);
  });

  it('dials with tel: and swallows a device with no dialler', async () => {
    const { callPhone } = await import('./contact');
    callPhone('+48123456789');
    expect(stubs.openURL).toHaveBeenCalledWith('tel:+48123456789');

    stubs.openURL.mockRejectedValueOnce(new Error('no dialler'));
    expect(() => callPhone('+48123456789')).not.toThrow();
  });

  it('texts with sms:, joining the body the way each platform wants', async () => {
    const { textPhone } = await import('./contact');
    textPhone('+48123456789', 'on your way');
    expect(stubs.openURL).toHaveBeenCalledWith('sms:+48123456789&body=on%20your%20way');
  });

  it('mails with mailto:', async () => {
    const { emailAddress } = await import('./contact');
    emailAddress('driver@fleet.example');
    expect(stubs.openURL).toHaveBeenCalledWith('mailto:driver@fleet.example');
  });
});
