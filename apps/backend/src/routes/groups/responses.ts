import { VehicleGroupSchema } from '@routly/shared';
import { z } from 'zod';
import { isoDateTime, paginatedResponse, responseSchemas } from '../../lib/openapi/response.js';

/**
 * Response schemas for the groups operations.
 *
 * Where `@routly/shared` already describes the shape (`VehicleGroupSchema` —
 * the same schema the frontend reads), it is reused rather than redeclared:
 * one source for the wire shape on both sides. Domain-specific envelopes
 * (list counts, detail with vehicles, tree) are declared here, listing every
 * field the frontend reads.
 */

// ---------------------------------------------------------------------------
// Shared pieces
// ---------------------------------------------------------------------------

const groupRefSchema = z.looseObject({
  id: z.string(),
  name: z.string(),
});

const groupVehicleSchema = z.looseObject({
  id: z.string(),
  name: z.string(),
  plateNumber: z.string(),
  isActive: z.boolean(),
});

/** POST /v1/groups, PATCH /v1/groups/:id — raw Prisma row + parent include. */
const groupBareSchema = VehicleGroupSchema.extend({
  parent: groupRefSchema.nullable().optional(),
  createdAt: isoDateTime(),
  updatedAt: isoDateTime(),
});

const groupListItemSchema = VehicleGroupSchema.extend({
  parent: groupRefSchema.nullable().optional(),
  children: z.array(groupRefSchema),
  vehicleCount: z.number(),
  childCount: z.number(),
  createdAt: isoDateTime(),
  updatedAt: isoDateTime(),
});

const groupDetailSchema = VehicleGroupSchema.extend({
  parent: groupRefSchema.nullable().optional(),
  children: z.array(groupRefSchema),
  vehicles: z.array(groupVehicleSchema),
  vehicleCount: z.number(),
  createdAt: isoDateTime(),
  updatedAt: isoDateTime(),
});

// ---------------------------------------------------------------------------
// GET /v1/groups, GET /v1/groups/:id, POST, PATCH (bare rows)
// ---------------------------------------------------------------------------

export const groupListResponses = responseSchemas({
  200: paginatedResponse(groupListItemSchema),
});

export const groupDetailResponses = responseSchemas({ 200: groupDetailSchema });

export const groupCreateResponses = responseSchemas({ 201: groupBareSchema });

export const groupUpdateResponses = responseSchemas({ 200: groupBareSchema });

// ---------------------------------------------------------------------------
// GET /v1/groups/tree
// ---------------------------------------------------------------------------

interface GroupTreeNode {
  id: string;
  name: string;
  description: string | null;
  vehicleCount: number;
  children: GroupTreeNode[];
}

const groupTreeNodeScalars = {
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  vehicleCount: z.number(),
};

const groupTreeNodeSchema: z.ZodType<GroupTreeNode> = z.looseObject({
  ...groupTreeNodeScalars,
  children: z.array(z.lazy(() => groupTreeNodeSchema)),
});

const groupTreeSchema = z.looseObject({
  tree: z.array(groupTreeNodeSchema),
  meta: z.looseObject({
    total: z.number(),
    limit: z.number(),
    truncated: z.boolean(),
  }),
});

/**
 * The node as a shared OpenAPI component.
 *
 * `z.toJSONSchema` cannot represent the `children` recursion — it emits a
 * `$ref` to a component that does not exist, which breaks SDK generation.
 * The scalar properties are still derived from the Zod scalars above; only
 * the recursive edge is written out, pointing at this component. Registered
 * with `fastify.addSchema` in `tree.ts`.
 */
const nodeScalarsJson = z.toJSONSchema(z.looseObject(groupTreeNodeScalars), {
  target: 'openapi-3.0',
  io: 'output',
}) as { properties: Record<string, unknown> };

export const groupTreeNodeComponent = {
  $id: 'GroupTreeNode',
  type: 'object',
  required: ['id', 'name', 'vehicleCount', 'children'],
  properties: {
    ...nodeScalarsJson.properties,
    // Fastify ref format: `@fastify/swagger` renders this as
    // `#/components/schemas/GroupTreeNode` in the OpenAPI document.
    children: { type: 'array', items: { $ref: 'GroupTreeNode#' } },
  },
};

const groupTreeDocs = {
  type: 'object',
  required: ['tree', 'meta'],
  properties: {
    tree: { type: 'array', items: { $ref: 'GroupTreeNode#' } },
    meta: {
      type: 'object',
      required: ['total', 'limit', 'truncated'],
      properties: {
        total: { type: 'number' },
        limit: { type: 'number' },
        truncated: { type: 'boolean' },
      },
    },
  },
};

export const groupTreeResponses = responseSchemas({ 200: groupTreeSchema }, { 200: groupTreeDocs });
