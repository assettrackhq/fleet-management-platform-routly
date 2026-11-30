import type { DeviceCommandType, TelemetryProvider } from '@prisma/client';
import { z } from 'zod';
import {
  DEFAULT_COMMAND_TTL_SECONDS,
  MAX_COMMAND_TTL_SECONDS,
  MIN_COMMAND_TTL_SECONDS,
} from '../../services/deviceCommands/ttl.js';

/** Request shapes and the response projection for the device-command routes. */

export const commandParams = z.object({
  id: z.string().uuid().describe('Vehicle id'),
});

/** Types only an admin may send, and why each is on the list. */
export const ADMIN_ONLY: DeviceCommandType[] = [
  'ENGINE_STOP', // Stops a vehicle.
  'REBOOT', // Takes the tracker off the air for a minute.
  'CUSTOM', // Arbitrary text to a device; unbounded by definition.
];

export const commandBody = z.object({
  type: z
    .enum([
      'ENGINE_STOP',
      'ENGINE_RESUME',
      'OUTPUT_ON',
      'OUTPUT_OFF',
      'REQUEST_POSITION',
      'REBOOT',
      'CUSTOM',
    ])
    .describe(
      'What to tell the tracker. ENGINE_STOP, ENGINE_RESUME, OUTPUT_ON, OUTPUT_OFF, REBOOT and ' +
        'CUSTOM are control commands: an API credential needs the commands:control scope and an ' +
        'Idempotency-Key header. ENGINE_STOP, REBOOT and CUSTOM also need the ADMIN role.'
    ),
  /** Raw text for CUSTOM. Nothing else reads it. */
  text: z
    .string()
    .min(1)
    .max(500)
    .optional()
    .describe('Raw device text, sent as-is. Only read for CUSTOM.'),
  /** Which digital output, for OUTPUT_ON and OUTPUT_OFF. */
  index: z
    .number()
    .int()
    .min(1)
    .max(16)
    .optional()
    .describe('Digital output number for OUTPUT_ON and OUTPUT_OFF. Defaults to 1.'),
  ttlSeconds: z
    .number()
    .int()
    .min(MIN_COMMAND_TTL_SECONDS)
    .max(MAX_COMMAND_TTL_SECONDS)
    .optional()
    .describe(
      `How long the gateway may hold the command for an offline tracker, in seconds ` +
        `(${MIN_COMMAND_TTL_SECONDS}–${MAX_COMMAND_TTL_SECONDS}, default ${DEFAULT_COMMAND_TTL_SECONDS}). ` +
        'A command not executed by then is withdrawn and marked EXPIRED.'
    ),
});

/** The payload a command carries, from the fields the body may hold. */
export function commandPayload(body: z.infer<typeof commandBody>): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  if (body.type === 'CUSTOM') payload.text = body.text ?? '';
  if (body.type === 'OUTPUT_ON' || body.type === 'OUTPUT_OFF') payload.index = body.index ?? 1;
  return payload;
}

export const cancelParams = z.object({
  commandId: z.string().uuid().describe('Command id'),
});

export const historyQuery = z.object({
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(100)
    .default(25)
    .describe('How many of the most recent commands to return, newest first.'),
});

export function presentCommand(command: {
  id: string;
  type: DeviceCommandType;
  payload: unknown;
  provider: TelemetryProvider;
  status: string;
  providerRef: string | null;
  error: string | null;
  requestedById: string | null;
  ttlSeconds: number | null;
  expiresAt: Date | null;
  response: unknown;
  sentAt: Date | null;
  executedAt: Date | null;
  createdAt: Date;
}) {
  return {
    id: command.id,
    type: command.type,
    payload: command.payload,
    provider: command.provider,
    status: command.status,
    providerRef: command.providerRef,
    error: command.error,
    requestedById: command.requestedById,
    ttlSeconds: command.ttlSeconds,
    expiresAt: command.expiresAt,
    response: command.response ?? null,
    sentAt: command.sentAt,
    executedAt: command.executedAt,
    createdAt: command.createdAt,
  };
}
