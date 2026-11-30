import { HttpResponse, http } from 'msw';
import { fixtureUuid } from '../fixtureUuid';
import { json } from './support';

/**
 * Device commands, in the demo.
 *
 * The demo fleet is bound to `traccar`, so the panel offers the full set and a
 * visitor can see what the product does. Nothing leaves the browser: the
 * "gateway" is this file, and the one refusal it models is the one worth
 * seeing — stopping the engine on a vehicle that is moving.
 */

type CommandType =
  | 'ENGINE_STOP'
  | 'ENGINE_RESUME'
  | 'OUTPUT_ON'
  | 'OUTPUT_OFF'
  | 'REQUEST_POSITION'
  | 'REBOOT'
  | 'CUSTOM';

interface DemoCommand {
  id: string;
  vehicleId: string;
  type: CommandType;
  payload: Record<string, unknown>;
  provider: string;
  status: 'PENDING' | 'SENT' | 'FAILED' | 'EXECUTED' | 'EXPIRED' | 'CANCELLED';
  providerRef: string | null;
  error: string | null;
  requestedById: string | null;
  ttlSeconds: number | null;
  expiresAt: string | null;
  response: unknown;
  sentAt: string | null;
  executedAt: string | null;
  createdAt: string;
}

interface DemoTemplate {
  id: string;
  name: string;
  trackerType: string | null;
  type: CommandType;
  payload: Record<string, unknown>;
  ttlSeconds: number | null;
  createdAt: string;
}

const sent: DemoCommand[] = [];

// The demo has no tracker families to tell apart, so every template is offered everywhere.
const templates: DemoTemplate[] = [
  {
    id: fixtureUuid('tpl_demo_close_relay'),
    name: 'Close relay 1',
    trackerType: null,
    type: 'CUSTOM',
    payload: { text: 'setdigout 1' },
    ttlSeconds: 3600,
    createdAt: new Date('2026-10-01T09:00:00Z').toISOString(),
  },
];

/**
 * Every vehicle in the demo whose plate ends in an even digit is "moving" for
 * the purpose of the safety rule. Deterministic, so the refusal is
 * reproducible rather than a coin toss a visitor cannot repeat.
 */
function isMoving(vehicleId: string): boolean {
  const last = vehicleId.charCodeAt(vehicleId.length - 1);
  return last % 2 === 0;
}

export const deviceCommandHandlers = [
  http.get('*/v1/commands/capabilities', () =>
    json({
      data: [
        {
          provider: 'traccar',
          supports: [
            'ENGINE_STOP',
            'ENGINE_RESUME',
            'OUTPUT_ON',
            'OUTPUT_OFF',
            'REQUEST_POSITION',
            'REBOOT',
            'CUSTOM',
          ],
        },
        // The real limitation, not a simplification: Flespi's command names are
        // per protocol, so there is no portable engine cut to offer.
        { provider: 'flespi', supports: ['CUSTOM'] },
      ],
      adminOnly: ['ENGINE_STOP', 'REBOOT', 'CUSTOM'],
    })
  ),

  http.get('*/v1/vehicles/:id/commands', ({ params }) =>
    json({ data: sent.filter((row) => row.vehicleId === params.id) })
  ),

  http.post('*/v1/vehicles/:id/commands', async ({ params, request }) => {
    const body = (await request.json()) as {
      type: CommandType;
      text?: string;
      index?: number;
      ttlSeconds?: number;
    };
    const vehicleId = String(params.id);

    if (body.type === 'ENGINE_STOP' && isMoving(vehicleId)) {
      return HttpResponse.json(
        {
          title: 'Command not sent',
          detail: 'The vehicle is moving at 47 km/h. Stopping the engine is refused above 5 km/h',
          status: 409,
        },
        { status: 409 }
      );
    }

    const command: DemoCommand = {
      id: fixtureUuid(`cmd_${Date.now()}`),
      vehicleId,
      type: body.type,
      payload: body.text ? { text: body.text } : body.index ? { index: body.index } : {},
      provider: 'traccar',
      status: 'SENT',
      providerRef: String(Math.floor(Math.random() * 100000)),
      error: null,
      requestedById: null,
      ttlSeconds: body.ttlSeconds ?? 86400,
      expiresAt: new Date(Date.now() + (body.ttlSeconds ?? 86400) * 1000).toISOString(),
      response: null,
      sentAt: new Date().toISOString(),
      executedAt: null,
      createdAt: new Date().toISOString(),
    };
    sent.unshift(command);
    return json(command, { status: 202 });
  }),

  http.delete('*/v1/commands/:commandId', ({ params }) => {
    const command = sent.find((row) => row.id === params.commandId);
    if (!command) {
      return HttpResponse.json(
        { title: 'Not found', detail: 'Command not found', status: 404 },
        { status: 404 }
      );
    }
    if (command.status !== 'SENT') {
      return HttpResponse.json(
        {
          title: 'Command not cancelled',
          detail: `A ${command.status} command can no longer be cancelled`,
          status: 409,
        },
        { status: 409 }
      );
    }
    command.status = 'CANCELLED';
    return json(command);
  }),

  http.get('*/v1/vehicles/:id/command-templates', () => json({ data: templates })),

  http.post('*/v1/vehicles/:id/command-templates', async ({ request }) => {
    const body = (await request.json()) as {
      name: string;
      type: CommandType;
      text?: string;
      index?: number;
      ttlSeconds?: number;
    };
    const template: DemoTemplate = {
      id: fixtureUuid(`tpl_${Date.now()}`),
      name: body.name,
      trackerType: null,
      type: body.type,
      payload: body.text ? { text: body.text } : body.index ? { index: body.index } : {},
      ttlSeconds: body.ttlSeconds ?? null,
      createdAt: new Date().toISOString(),
    };
    templates.push(template);
    return json(template, { status: 201 });
  }),

  http.delete('*/v1/command-templates/:id', ({ params }) => {
    const index = templates.findIndex((row) => row.id === params.id);
    if (index >= 0) templates.splice(index, 1);
    return new HttpResponse(null, { status: 204 });
  }),
];
