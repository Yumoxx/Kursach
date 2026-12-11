import { z } from 'zod';

const SCORE_MIN = 1;
const SCORE_MAX = 10;
const COMMENT_MAX = 1000;

export const createRatingSchema = z
  .object({
    score: z.number().int().min(SCORE_MIN).max(SCORE_MAX),
    comment: z.string().trim().max(COMMENT_MAX).nullable().optional(),
    filmId: z.number().int().positive().optional(),
    seriesId: z.number().int().positive().optional(),
  })
  .refine(
    (data) => (data.filmId !== undefined) !== (data.seriesId !== undefined),
    {
      message: 'Exactly one of filmId or seriesId must be provided',
      path: ['filmId'],
    },
  );

export const updateRatingSchema = z.object({
  score: z.number().int().min(SCORE_MIN).max(SCORE_MAX).optional(),
  comment: z.string().trim().max(COMMENT_MAX).nullable().optional(),
});
