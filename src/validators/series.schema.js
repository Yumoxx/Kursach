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
const YEAR_MIN = 1900;
const YEAR_MAX = new Date().getFullYear() + 5;
const SEASONS_MIN = 1;
const SEASONS_MAX = 100;
const EPISODES_MIN = 1;
const EPISODES_MAX = 5000;

export const seriesStatusSchema = z.enum(['ongoing', 'ended', 'cancelled']);

const seriesBaseFields = z.object({
  title: z.string().trim().min(TITLE_MIN).max(TITLE_MAX),
  description: z.string().trim().max(DESCRIPTION_MAX).nullable().optional(),
  startYear: z.number().int().min(YEAR_MIN).max(YEAR_MAX),
  endYear: z.number().int().min(YEAR_MIN).max(YEAR_MAX).nullable().optional(),
  seasonsCount: z.number().int().min(SEASONS_MIN).max(SEASONS_MAX),
  episodesCount: z.number().int().min(EPISODES_MIN).max(EPISODES_MAX).nullable().optional(),
  status: seriesStatusSchema.optional(),
  posterUrl: posterUrlSchema.nullable().optional(),
  directorId: z.number().int().positive(),
  genreIds: genreIdsSchema.optional(),
});

function hasValidYearRange(data) {
  if (data.startYear === undefined || data.endYear === undefined || data.endYear === null) {
    return true;
  }
  return data.endYear >= data.startYear;
}

export const createSeriesSchema = seriesBaseFields
  .extend({
    status: seriesStatusSchema.default('ongoing'),
    genreIds: genreIdsSchema.default([]),
  })
  .refine(hasValidYearRange, {
    message: 'endYear must be greater than or equal to startYear',
    path: ['endYear'],
  });

export const updateSeriesSchema = seriesBaseFields
  .partial()
  .refine(hasValidYearRange, {
    message: 'endYear must be greater than or equal to startYear',
    path: ['endYear'],
  });

export const seriesQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().min(1).max(TITLE_MAX).optional(),
  genreId: z.coerce.number().int().positive().optional(),
  directorId: z.coerce.number().int().positive().optional(),
  status: seriesStatusSchema.optional(),
  year: z.coerce.number().int().min(YEAR_MIN).max(YEAR_MAX).optional(),
  sortBy: z.enum(['title', 'startYear', 'createdAt']).default('createdAt'),
  order: sortOrderSchema.default('desc'),
});
