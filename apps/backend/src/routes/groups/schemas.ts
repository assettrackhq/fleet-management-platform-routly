import { patchOf } from '@routly/shared';
import { z } from 'zod';
import {
  COLLECTION_MAX_LIMIT,
  createPaginationSchema,
  searchSchema,
} from '../../schemas/common.js';
import { describeFields, describeLike, pageDescriptions } from '../../schemas/describe.js';

// Validation schemas
export const groupIdParam = z.object({
  id: z.string().uuid().describe('Group ID (UUID), as returned by listGroups.'),
});

export const groupQuerySchema = describeFields(
  createPaginationSchema({
    limit: 50,
    maxLimit: COLLECTION_MAX_LIMIT,
  })
    .merge(searchSchema)
    .extend({
      parentId: z.string().uuid().optional().nullable(),
    }),
  {
    ...pageDescriptions(50, COLLECTION_MAX_LIMIT),
    search: 'Case-insensitive substring match on group name or description.',
    parentId:
      'Only direct children of this group (UUID). Pass null to list root groups only. Omit for all groups.',
  }
);

export const groupTreeQuerySchema = describeFields(
  searchSchema.extend({
    limit: z.coerce.number().int().min(1).max(500).default(200),
  }),
  {
    search: 'Case-insensitive substring match on group name.',
    limit: 'Maximum groups loaded into the tree, 1-500. Defaults to 200.',
  }
);

export const createGroupSchema = z.object({
  name: z.string().min(1).max(100).describe('Group name, 1-100 characters.'),
  description: z
    .string()
    .max(500)
    .optional()
    .nullable()
    .describe('Free-text description, up to 500 characters.'),
  parentId: z
    .string()
    .uuid()
    .optional()
    .nullable()
    .describe(
      'Parent group (UUID) to nest under, or null for a root group. Must exist in the organization.'
    ),
});

export const updateGroupSchema = describeLike(patchOf(createGroupSchema), createGroupSchema);

/** Tree node type for group hierarchy */
export type TreeNode = {
  id: string;
  name: string;
  description: string | null;
  vehicleCount: number;
  children: TreeNode[];
};
