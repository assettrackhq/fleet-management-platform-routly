import { describe, expect, it, vi } from 'vitest';
import type { EmailConfig } from '../email/config.js';
import { NotificationMailer, type SendMailArgs } from '../email/NotificationMailer.js';
import { createMemoryThrottle } from '../email/transport.js';

/**
 * In-app notifications only reach someone with the tab open, so a fuel drain at
 * three in the morning was seen by nobody. This is the way out of the browser.
 */

const config: EmailConfig = {
  host: 'smtp.example.com',
  port: 587,
  secure: false,
  from: 'routly@example.com',
  appUrl: 'https://fms.example.com',
  throttleSeconds: 900,
};

function fakeTransport() {
  const sent: SendMailArgs[] = [];
  return {
    sent,
    transport: {
      send: vi.fn(async (args: SendMailArgs) => {
        sent.push(args);
      }),
    },
  };
}

const notification = (over: Partial<Parameters<typeof makeNotification>[0]> = {}) =>
  makeNotification(over);

function makeNotification(over: Record<string, unknown> = {}) {
  return {
    type: 'FUEL_DRAIN',
    title: 'Fuel Drain: Truck 021',
    message: '42.5 L lost — check for a siphon or a leak',
    severity: 'CRITICAL' as const,
    vehicleId: 'veh1',
    vehicleName: 'Truck 021',
    timestamp: new Date('2026-08-13T03:12:00Z'),
    ...over,
  };
}

describe('notification email', () => {
  it('sends one message to the recipient', async () => {
    const { transport, sent } = fakeTransport();
    const mailer = new NotificationMailer(config, transport, createMemoryThrottle());

    const count = await mailer.send([
      { email: 'ops@example.com', category: 'fuel', notifications: [notification()] },
    ]);

    expect(count).toBe(1);
    expect(sent[0].to).toBe('ops@example.com');
    expect(sent[0].subject).toBe('[Critical] Fuel Drain: Truck 021');
    expect(sent[0].text).toContain('42.5 L lost');
    expect(sent[0].text).toContain('https://fms.example.com/dashboard');
  });

  it('collapses a burst into a single email rather than one per event', async () => {
    // Seventy harsh-driving events in a day must not be seventy emails.
    const { transport, sent } = fakeTransport();
    const mailer = new NotificationMailer(config, transport, createMemoryThrottle());

    await mailer.send([
      {
        email: 'ops@example.com',
        category: 'harsh',
        notifications: [
          notification({ type: 'HARSH_BRAKING', title: 'Harsh Braking: Truck 021' }),
          notification({ type: 'HARSH_CORNERING', title: 'Harsh Cornering: Truck 021' }),
          notification({ type: 'HARSH_ACCELERATION', title: 'Harsh Acceleration: Truck 021' }),
        ],
      },
    ]);

    expect(sent).toHaveLength(1);
    expect(sent[0].subject).toContain('and 2 more');
  });

  it('leads with the most severe event in the subject', async () => {
    const { transport, sent } = fakeTransport();
    const mailer = new NotificationMailer(config, transport, createMemoryThrottle());

    await mailer.send([
      {
        email: 'ops@example.com',
        category: 'fuel',
        notifications: [
          notification({ severity: 'INFO', title: 'Refuelled: Truck 021' }),
          notification({ severity: 'CRITICAL', title: 'Fuel Drain: Truck 021' }),
        ],
      },
    ]);

    expect(sent[0].subject).toBe('[Critical] Fuel Drain: Truck 021 and 1 more');
  });

  it('stays quiet for the rest of the window after writing once', async () => {
    let now = 0;
    const { transport, sent } = fakeTransport();
    const mailer = new NotificationMailer(
      config,
      transport,
      createMemoryThrottle(() => now)
    );

    const batch = () => [
      { email: 'ops@example.com', category: 'harsh', notifications: [notification()] },
    ];

    await mailer.send(batch());
    now += 60_000; // one minute later
    await mailer.send(batch());

    expect(sent).toHaveLength(1);
  });

  it('writes again once the window has passed', async () => {
    let now = 0;
    const { transport, sent } = fakeTransport();
    const mailer = new NotificationMailer(
      config,
      transport,
      createMemoryThrottle(() => now)
    );

    const batch = () => [
      { email: 'ops@example.com', category: 'harsh', notifications: [notification()] },
    ];

    await mailer.send(batch());
    now += 901_000;
    await mailer.send(batch());

    expect(sent).toHaveLength(2);
  });

  it('throttles per category, so a fuel alert is not swallowed by driving noise', async () => {
    const { transport, sent } = fakeTransport();
    const mailer = new NotificationMailer(config, transport, createMemoryThrottle());

    await mailer.send([
      { email: 'ops@example.com', category: 'harsh', notifications: [notification()] },
      { email: 'ops@example.com', category: 'fuel', notifications: [notification()] },
    ]);

    expect(sent).toHaveLength(2);
  });

  it('does not let a failed send break the batch', async () => {
    const sent: SendMailArgs[] = [];
    const transport = {
      send: vi.fn(async (args: SendMailArgs) => {
        if (args.to === 'broken@example.com') throw new Error('550 mailbox unavailable');
        sent.push(args);
      }),
    };
    const mailer = new NotificationMailer(config, transport, createMemoryThrottle());

    const count = await mailer.send([
      { email: 'broken@example.com', category: 'fuel', notifications: [notification()] },
      { email: 'ops@example.com', category: 'fuel', notifications: [notification()] },
    ]);

    expect(count).toBe(1);
    expect(sent).toHaveLength(1);
  });

  it('escapes recipient-visible text in the HTML body', async () => {
    const { transport, sent } = fakeTransport();
    const mailer = new NotificationMailer(config, transport, createMemoryThrottle());

    await mailer.send([
      {
        email: 'ops@example.com',
        category: 'fuel',
        notifications: [notification({ vehicleName: '<script>alert(1)</script>' })],
      },
    ]);

    expect(sent[0].html).not.toContain('<script>');
    expect(sent[0].html).toContain('&lt;script&gt;');
  });
});
