import Fastify, { type FastifyInstance } from 'fastify';
import fp from 'fastify-plugin';
import { afterEach, describe, expect, it, vi } from 'vitest';

const reminders = vi.hoisted(() => ({
  collectDueReminders: vi.fn(),
  collectDocumentExpiries: vi.fn(),
}));
vi.mock('../../services/maintenance/reminders.js', () => ({
  collectDueReminders: reminders.collectDueReminders,
}));
vi.mock('../../services/maintenance/documents.js', () => ({
  collectDocumentExpiries: reminders.collectDocumentExpiries,
}));

const { default: maintenanceScheduler } = await import('../maintenanceScheduler.js');

/** The scheduler needs a plugin named `prisma`; it never touches it here. */
const prismaStub = fp(async () => {}, { name: 'prisma' });

async function build(send: (mail: unknown) => Promise<void>): Promise<FastifyInstance> {
  const fastify = Fastify({ logger: false });
  fastify.decorate('mailer', { send } as never);
  await fastify.register(prismaStub);
  await fastify.register(maintenanceScheduler);
  await fastify.ready();
  return fastify;
}

/**
 * A plan reminder is marked as sent before its email goes, so a document
 * step that fails after it must not take that email down with it.
 */
describe('maintenance scheduler', () => {
  afterEach(() => vi.clearAllMocks());

  it('still mails plan reminders when the document watch throws', async () => {
    const recipient = { email: 'a@example.com', category: 'maintenance', notifications: [] };
    reminders.collectDueReminders.mockResolvedValue({ created: 1, plans: 1, mail: [recipient] });
    reminders.collectDocumentExpiries.mockRejectedValue(new Error('documents down'));
    const send = vi.fn().mockResolvedValue(undefined);
    const fastify = await build(send);

    await fastify.runMaintenanceReminders({ force: true });

    expect(send).toHaveBeenCalledWith([recipient]);
    await fastify.close();
  });
});
