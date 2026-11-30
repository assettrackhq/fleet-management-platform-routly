/**
 * What Hermes does not have and MSW expects.
 *
 * MSW is written for browsers and for Node, and its bundle reaches for a few
 * globals while its modules are being evaluated. Hermes has none of them, so
 * importing MSW threw before it could install anything — and because that
 * happened inside the root layout's module, expo-router reported the layout as
 * having no default export, which is a confusing way to be told that an import
 * crashed.
 *
 * These are shims, not implementations. This app mocks HTTP in a single
 * JavaScript context, so nothing here needs to do the thing it is named after:
 * the message event only has to carry its payload, and the broadcast channel
 * has no second context to broadcast to. Each is installed only when absent,
 * so a runtime that has the real one keeps it.
 */

const global = globalThis as Record<string, unknown>;

interface MessageEventInit {
  data?: unknown;
  origin?: string;
  lastEventId?: string;
}

if (typeof global.MessageEvent === 'undefined') {
  class MessageEventShim {
    type: string;
    data: unknown;
    origin: string;
    lastEventId: string;

    constructor(type: string, init: MessageEventInit = {}) {
      this.type = type;
      this.data = init.data ?? null;
      this.origin = init.origin ?? '';
      this.lastEventId = init.lastEventId ?? '';
    }
  }

  // Deliberately not inheriting from the platform's `Event`: its `type` is a
  // getter, so the constructor's assignment throws through the prototype
  // chain. Nothing on the HTTP path checks `instanceof Event`.
  global.MessageEvent = MessageEventShim;
}

if (typeof global.BroadcastChannel === 'undefined') {
  /**
   * MSW uses this to keep several browser tabs in step. A phone has one
   * JavaScript context, so there is nobody on the other end and posting is a
   * no-op rather than something to queue.
   */
  class BroadcastChannelShim {
    name: string;
    onmessage: ((event: unknown) => void) | null = null;
    onmessageerror: ((event: unknown) => void) | null = null;

    constructor(name: string) {
      this.name = name;
    }

    postMessage(): void {}
    addEventListener(): void {}
    removeEventListener(): void {}
    close(): void {}
  }

  global.BroadcastChannel = BroadcastChannelShim;
}

if (typeof global.structuredClone === 'undefined') {
  // Only ever handed the JSON that came out of a handler, so a round trip
  // through JSON is a faithful copy of everything this app puts through it.
  global.structuredClone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
}
