import type { paths } from '@routly/sdk';
import { request, sdk } from './client';

/**
 * Commands: the one thing Routly sends out to a tracker instead of receiving.
 *
 * `SENT` means the gateway queued it; a tracker parked in a basement gets it
 * when it next connects. The server then settles the row to `EXECUTED` or
 * `FAILED`, or `EXPIRED` once its TTL passes, and an operator can `CANCEL` it
 * while it waits.
 */

export type DeviceCommandType =
  | 'ENGINE_STOP'
  | 'ENGINE_RESUME'
  | 'OUTPUT_ON'
  | 'OUTPUT_OFF'
  | 'REQUEST_POSITION'
  | 'REBOOT'
  | 'CUSTOM';

export type DeviceCommandStatus =
  | 'PENDING'
  | 'SENT'
  | 'FAILED'
  | 'EXECUTED'
  | 'EXPIRED'
  | 'CANCELLED';

export type DeviceCommandView =
  paths['/v1/vehicles/{id}/commands']['post']['responses'][202]['content']['application/json'];

export type CommandCapabilities =
  paths['/v1/commands/capabilities']['get']['responses'][200]['content']['application/json'];

/** text carries CUSTOM payloads; index selects the output for OUTPUT_ON/OFF. */
export type SendCommandInput =
  paths['/v1/vehicles/{id}/commands']['post']['requestBody']['content']['application/json'];

export function getCommandCapabilities(): Promise<CommandCapabilities> {
  return request(sdk.GET('/v1/commands/capabilities'));
}

export async function getVehicleCommands(vehicleId: string): Promise<DeviceCommandView[]> {
  const res = await request(
    sdk.GET('/v1/vehicles/{id}/commands', { params: { path: { id: vehicleId } } })
  );
  return res.data;
}

export async function sendVehicleCommand(vehicleId: string, input: SendCommandInput) {
  return request(
    sdk.POST('/v1/vehicles/{id}/commands', {
      params: { path: { id: vehicleId } },
      body: input,
    })
  );
}

export function cancelVehicleCommand(commandId: string) {
  return request(sdk.DELETE('/v1/commands/{commandId}', { params: { path: { commandId } } }));
}

export type CommandTemplateView =
  paths['/v1/vehicles/{id}/command-templates']['get']['responses'][200]['content']['application/json']['data'][number];

export type CreateTemplateInput =
  paths['/v1/vehicles/{id}/command-templates']['post']['requestBody']['content']['application/json'];

export async function getCommandTemplates(vehicleId: string): Promise<CommandTemplateView[]> {
  const res = await request(
    sdk.GET('/v1/vehicles/{id}/command-templates', { params: { path: { id: vehicleId } } })
  );
  return res.data;
}

export function createCommandTemplate(vehicleId: string, input: CreateTemplateInput) {
  return request(
    sdk.POST('/v1/vehicles/{id}/command-templates', {
      params: { path: { id: vehicleId } },
      body: input,
    })
  );
}

export function deleteCommandTemplate(templateId: string) {
  return request(
    sdk.DELETE('/v1/command-templates/{id}', { params: { path: { id: templateId } } })
  );
}
