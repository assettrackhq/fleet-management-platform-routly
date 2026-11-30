import { TelemetryProvider } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import type { CommandCapable } from '../telemetry-providers/commands.js';
import { FlespiCommands, loadFlespiCommandConfig } from '../telemetry-providers/flespi/commands.js';
import {
  GenericHttpCommands,
  loadGenericCommandConfig,
} from '../telemetry-providers/generic/commands.js';
import {
  loadTraccarCommandConfig,
  TraccarCommands,
} from '../telemetry-providers/traccar/commands.js';

/**
 * Which gateways this deployment can talk back to.
 *
 * Built once from the environment. A provider whose outbound credentials are
 * absent is simply not here, which is how a fleet that only receives telemetry
 * gets a clear "commands are not configured for Traccar" rather than a failed
 * request against a URL nobody set.
 *
 * Inbound registration is separate and stays in `registry.ts`: a fleet can
 * receive from a gateway it cannot send to, and usually does.
 */

let senders: Map<TelemetryProvider, CommandCapable> | null = null;

function build(): Map<TelemetryProvider, CommandCapable> {
  const built = new Map<TelemetryProvider, CommandCapable>();

  const traccar = loadTraccarCommandConfig();
  if (traccar) built.set(TelemetryProvider.traccar, new TraccarCommands(traccar));

  const flespi = loadFlespiCommandConfig();
  if (flespi) built.set(TelemetryProvider.flespi, new FlespiCommands(flespi));

  const generic = loadGenericCommandConfig();
  if (generic) built.set(TelemetryProvider.generic, new GenericHttpCommands(generic));

  return built;
}

export function commandSenderFor(providerId: TelemetryProvider): CommandCapable | undefined {
  senders ??= build();
  return senders.get(providerId);
}

/** Which providers can be sent to, for the screen that has to say so. */
export function configuredCommandProviders(): TelemetryProvider[] {
  senders ??= build();
  return [...senders.keys()];
}

/** Tests change the environment between cases; nothing else should call this. */
export function resetCommandSenders(): void {
  senders = null;
}

/** Logged once at boot, so an operator learns this before they need it. */
export function logCommandCapabilities(fastify: FastifyInstance): void {
  const providers = configuredCommandProviders();
  if (providers.length === 0) {
    fastify.log.info('No outbound command gateway configured; device commands are unavailable');
    return;
  }
  fastify.log.info({ providers }, 'Device commands enabled');
}
