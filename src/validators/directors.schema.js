import { z } from 'zod';
import { paginationQuerySchema } from './common.schema.js';

const NAME_MIN = 2;
const NAME_MAX = 100;
const COUNTRY_MAX = 60;
const BIRTH_YEAR_MIN = 1850;
const CURRENT_YEAR = new Date().getFullYear();

export const createDirectorSchema = z.object({
  name: z.string().trim().min(NAME_MIN).max(NAME_MAX),
  country: z.string().trim().max(COUNTRY_MAX).nullable().optional(),
  birthYear: z.number().int().min(BIRTH_YEAR_MIN).max(CURRENT_YEAR).nullable().optional(),
});

export const updateDirectorSchema = createDirectorSchema.partial();

export const directorsQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().min(1).max(100).optional(),
});
