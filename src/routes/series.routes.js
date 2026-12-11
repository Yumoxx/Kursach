import { Router } from 'express';
import { seriesController } from '../controllers/series.controller.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireRole } from '../middleware/requireRole.js';
import { validate } from '../middleware/validate.js';
import { idParamSchema, paginationQuerySchema } from '../validators/common.schema.js';
import {
  createSeriesSchema,
  seriesQuerySchema,
  updateSeriesSchema,
} from '../validators/series.schema.js';

const router = Router();

router.get('/', validate({ query: seriesQuerySchema }), seriesController.list);
router.get(
  '/:id/ratings',
  validate({ params: idParamSchema, query: paginationQuerySchema }),
  seriesController.listRatings,
);
router.get('/:id', validate({ params: idParamSchema }), seriesController.getById);
router.post(
  '/',
  requireAuth,
  requireRole('admin'),
  validate({ body: createSeriesSchema }),
  seriesController.create,
);
router.patch(
  '/:id',
  requireAuth,
  requireRole('admin'),
  validate({ params: idParamSchema, body: updateSeriesSchema, nonEmptyBody: true }),
  seriesController.update,
);
router.delete(
  '/:id',
  requireAuth,
  requireRole('admin'),
  validate({ params: idParamSchema }),
  seriesController.remove,
);

export default router;
