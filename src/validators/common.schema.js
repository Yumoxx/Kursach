import { z } from 'zod';
import { DEFAULT_LIMIT, DEFAULT_PAGE, MAX_LIMIT } from '../utils/pagination.js';

const POSTER_URL_MAX = 500;
const MAX_GENRES_PER_ITEM = 10;

export const idParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(DEFAULT_PAGE),
  limit: z.coerce.number().int().min(1).max(MAX_LIMIT).default(DEFAULT_LIMIT),
});

export const sortOrderSchema = z.enum(['asc', 'desc']);

export const posterUrlSchema = z
  .string()
  .trim()
  .max(POSTER_URL_MAX)
  .url()
  .refine((val) => /^https?:\/\//i.test(val), 'Poster URL must use http or https protocol');

export const genreIdsSchema = z
  .array(z.number().int().positive())
  .max(MAX_GENRES_PER_ITEM)
  .refine((ids) => new Set(ids).size === ids.length, 'Genre IDs must be unique');
