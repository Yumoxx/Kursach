import { Router } from 'express';
import { filmsController } from '../controllers/films.controller.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireRole } from '../middleware/requireRole.js';
import { validate } from '../middleware/validate.js';
import { idParamSchema, paginationQuerySchema } from '../validators/common.schema.js';
import { createFilmSchema, filmsQuerySchema, updateFilmSchema } from '../validators/films.schema.js';

const router = Router();

router.get('/', validate({ query: filmsQuerySchema }), filmsController.list);
router.get(
  '/:id/ratings',
  validate({ params: idParamSchema, query: paginationQuerySchema }),
  filmsController.listRatings,
);
router.get('/:id', validate({ params: idParamSchema }), filmsController.getById);
router.post(
  '/',
  requireAuth,
  requireRole('admin'),
  validate({ body: createFilmSchema }),
  filmsController.create,
);
router.patch(
  '/:id',
  requireAuth,
  requireRole('admin'),
  validate({ params: idParamSchema, body: updateFilmSchema, nonEmptyBody: true }),
  filmsController.update,
);
router.delete(
  '/:id',
  requireAuth,
  requireRole('admin'),
  validate({ params: idParamSchema }),
  filmsController.remove,
);

export default router;
