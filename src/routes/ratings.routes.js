import { Router } from 'express';
import { ratingsController } from '../controllers/ratings.controller.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireRole } from '../middleware/requireRole.js';
import { validate } from '../middleware/validate.js';
import { idParamSchema, paginationQuerySchema } from '../validators/common.schema.js';
import { createRatingSchema, updateRatingSchema } from '../validators/ratings.schema.js';

const router = Router();

// Declare /my before /:id routes so "my" is not parsed as an id param.
router.get(
  '/my',
  requireAuth,
  requireRole('user', 'admin'),
  validate({ query: paginationQuerySchema }),
  ratingsController.listMy,
);
router.post(
  '/',
  requireAuth,
  requireRole('user', 'admin'),
  validate({ body: createRatingSchema }),
  ratingsController.create,
);
router.patch(
  '/:id',
  requireAuth,
  requireRole('user', 'admin'),
  validate({ params: idParamSchema, body: updateRatingSchema, nonEmptyBody: true }),
  ratingsController.update,
);
router.delete(
  '/:id',
  requireAuth,
  requireRole('user', 'admin'),
  validate({ params: idParamSchema }),
  ratingsController.remove,
);

export default router;
