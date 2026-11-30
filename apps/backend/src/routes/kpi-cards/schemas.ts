import { patchOf } from '@routly/shared';
import { z } from 'zod';
import { idParam as makeIdParam } from '../../schemas/common.js';

/**
 * `config` is stored as opaque JSON on purpose: the builder owns that shape and
 * gains fields regularly, so it is not validated here.
 */
export const cardBody = z.object({
  title: z
    .string()
    .min(1)
    .max(120)
    .describe('Card title shown on the dashboard, 1-120 characters.'),
  config: z
    .record(z.string(), z.unknown())
    .default({})
    .describe(
      'Opaque card configuration owned by the dashboard builder (visualisation, metric, filters). Defaults to {}.'
    ),
  position: z
    .number()
    .int()
    .min(0)
    .default(0)
    .describe('Default sort position on the board, 0 = first. Defaults to 0.'),
  isActive: z
    .boolean()
    .default(true)
    .describe('Whether the card is shown on the board. Defaults to true.'),
});

export const cardUpdate = patchOf(cardBody);
export const idParam = makeIdParam('KPI card ID.');
export const layoutBody = z.object({
  layout: z
    .record(z.string(), z.unknown())
    .nullable()
    .describe(
      "Opaque arrangement of the cards on this user's board. Null resets to the default arrangement."
    ),
});
