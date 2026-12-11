import { z } from 'zod';
import { paginationQuerySchema } from './common.schema.js';

export const userRoleSchema = z.enum(['user', 'admin']);

export const usersQuerySchema = paginationQuerySchema.extend({
  role: userRoleSchema.optional(),
  search: z.string().trim().min(1).max(254).optional(),
});

export const updateUserRoleSchema = z.object({
  role: userRoleSchema,
});
