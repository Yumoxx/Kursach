import { z } from 'zod';
import {
  genreIdsSchema,
  paginationQuerySchema,
  posterUrlSchema,
  sortOrderSchema,
} from './common.schema.js';

const TITLE_MIN = 1;
const TITLE_MAX = 200;
const DESCRIPTION_MAX = 2000;
const RELEASE_YEAR_MIN = 1888;
const RELEASE_YEAR_MAX = new Date().getFullYear() + 5;
const DURATION_MIN = 1;
const DURATION_MAX = 600;

const filmBaseFields = z.object({
  title: z.string().trim().min(TITLE_MIN).max(TITLE_MAX),
  description: z.string().trim().max(DESCRIPTION_MAX).nullable().optional(),
  releaseYear: z.number().int().min(RELEASE_YEAR_MIN).max(RELEASE_YEAR_MAX),
  durationMin: z.number().int().min(DURATION_MIN).max(DURATION_MAX),
  posterUrl: posterUrlSchema.nullable().optional(),
  directorId: z.number().int().positive(),
  genreIds: genreIdsSchema.optional(),
});

export const createFilmSchema = filmBaseFields.extend({
  genreIds: genreIdsSchema.default([]),
});

export const updateFilmSchema = filmBaseFields.partial();

export const filmsQuerySchema = paginationQuerySchema
  .extend({
    search: z.string().trim().min(1).max(TITLE_MAX).optional(),
    genreId: z.coerce.number().int().positive().optional(),
    directorId: z.coerce.number().int().positive().optional(),
    year: z.coerce.number().int().min(RELEASE_YEAR_MIN).max(RELEASE_YEAR_MAX).optional(),
    yearFrom: z.coerce.number().int().min(RELEASE_YEAR_MIN).max(RELEASE_YEAR_MAX).optional(),
    yearTo: z.coerce.number().int().min(RELEASE_YEAR_MIN).max(RELEASE_YEAR_MAX).optional(),
    sortBy: z.enum(['title', 'releaseYear', 'createdAt']).default('createdAt'),
    order: sortOrderSchema.default('desc'),
  })
  .refine(
    (q) => q.yearFrom === undefined || q.yearTo === undefined || q.yearFrom <= q.yearTo,
    {
      message: 'yearFrom must be less than or equal to yearTo',
      path: ['yearFrom'],
    },
  );
