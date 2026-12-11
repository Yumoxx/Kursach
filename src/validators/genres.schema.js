import { z } from 'zod';

const NAME_MIN = 2;
const NAME_MAX = 40;
const DESCRIPTION_MAX = 300;

export const createGenreSchema = z.object({
  name: z.string().trim().min(NAME_MIN).max(NAME_MAX),
  description: z.string().trim().max(DESCRIPTION_MAX).nullable().optional(),
});

export const updateGenreSchema = createGenreSchema.partial();
