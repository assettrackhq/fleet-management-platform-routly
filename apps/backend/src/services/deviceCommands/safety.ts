import type { DeviceCommandType } from '@prisma/client';
import { parseTelemetryTimestamp } from '@routly/shared';
import type { FastifyInstance } from 'fastify';

/**
 * The one rule that is not about permissions.
 *
 * Cutting the engine relay on a vehicle that is moving is how a recovery
 * feature becomes a collision. Every serious immobiliser implementation refuses
 * it above walking pace and so does this one — a role check cannot help here,
 * because the person with the authority to send it is exactly the person who
 * will send it in a hurry.
 *
 * The threshold is deliberately not zero. GPS speed jitters by a couple of km/h
 * on a stationary vehicle, and a rule that never fires because of noise is not
 * a rule. Five km/h is below a brisk walk.
 *
 * note: this is the last reading, not the current one. A vehicle that went out
 * of coverage while moving reads as stationary once the reading ages, so the
 * staleness window matters as much as the speed: a reading older than five
 * minutes is treated as unknown and the command is refused. The upgrade path,
 * if a fleet needs the immobiliser to work in a tunnel, is a gateway that can
 * confirm the vehicle's state on demand.
 */

export const MAX_IMMOBILISE_SPEED_KMH = 5;
const MAX_READING_AGE_MS = 5 * 60 * 1000;

export interface SafetyVerdict {
  isAllowed: boolean;
  /** Why not, in words an operator can act on. */
  reason?: string;
}

const ALLOWED: SafetyVerdict = { isAllowed: true };

export async function checkCommandSafety(
  fastify: FastifyInstance,
  type: DeviceCommandType,
  ident: string | null
): Promise<SafetyVerdict> {
  // Only the immobiliser. Resuming the engine, asking for a position or
  // rebooting a tracker cannot hurt anybody at speed.
  if (type !== 'ENGINE_STOP') return ALLOWED;

  if (!ident) {
    return {
      isAllowed: false,
      reason: 'This vehicle reports no telemetry, so there is no way to know it is stopped',
    };
  }

  const position = await fastify.telemetry.getLatestPositionByIdent(ident);
  if (!position) {
    return { isAllowed: false, reason: 'No position on record, so the vehicle may be moving' };
  }

  // Telemetry text is zone-less UTC; `new Date()` would read it as local time.
  const readAt = parseTelemetryTimestamp(position.timestamp);
  if (!readAt) {
    return { isAllowed: false, reason: 'The last reading has no usable time, so it may be stale' };
  }
  const age = Date.now() - readAt.getTime();
  if (age > MAX_READING_AGE_MS) {
    return {
      isAllowed: false,
      reason: `The last reading is ${Math.round(age / 60000)} minutes old; the vehicle may be moving`,
    };
  }

  if (position.speed > MAX_IMMOBILISE_SPEED_KMH) {
    return {
      isAllowed: false,
      reason: `The vehicle is moving at ${Math.round(position.speed)} km/h. Stopping the engine is refused above ${MAX_IMMOBILISE_SPEED_KMH} km/h`,
    };
  }

  return ALLOWED;
}
