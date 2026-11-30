import { Linking, Platform } from 'react-native';

/**
 * Reaching a driver.
 *
 * These hand off to the system rather than doing anything themselves, which is
 * the point: the phone already has a dialler, a messages application and a
 * mail client, and each of them knows things this app does not — which SIM,
 * which account, what the number looks like in the address book.
 *
 * On web there is no `Linking` handler for `tel:` and `sms:` — asking it
 * throws — so the URL is handed to the browser instead, which knows how to
 * offer a call or a message application of its own.
 *
 * A failure here is a device with no such application, and there is nothing
 * useful to say about it, so it is swallowed rather than thrown into a screen
 * that would have to invent a message.
 */

const isWeb = Platform.OS === 'web';

function open(url: string): void {
  if (isWeb) {
    window.location.href = url;
    return;
  }
  void Linking.openURL(url).catch(() => {});
}

export function callPhone(phoneNumber: string): void {
  open(`tel:${phoneNumber}`);
}

export function textPhone(phoneNumber: string, body?: string): void {
  // iOS wants `&` before the body, Android wants `?`; getting it wrong drops
  // the message rather than failing, which is worse than either.
  const separator = Platform.OS === 'ios' ? '&' : '?';
  open(
    body ? `sms:${phoneNumber}${separator}body=${encodeURIComponent(body)}` : `sms:${phoneNumber}`
  );
}

export function emailAddress(address: string): void {
  open(`mailto:${address}`);
}
