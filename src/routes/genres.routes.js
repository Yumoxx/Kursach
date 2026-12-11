import { Router } from 'express';
import { genresController } from '../controllers/genres.controller.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireRole } from '../middleware/requireRole.js';
import { validate } from '../middleware/validate.js';
import { idParamSchema } from '../validators/common.schema.js';
import { createGenreSchema, updateGenreSchema } from '../validators/genres.schema.js';

const router = Router();

router.get('/', genresController.list);
router.get('/:id', validate({ params: idParamSchema }), genresController.getById);
router.post(
  '/',
  requireAuth,
  requireRole('admin'),
  validate({ body: createGenreSchema }),
  genresController.create,
);
router.patch(
  '/:id',
  requireAuth,
  requireRole('admin'),
  validate({ params: idParamSchema, body: updateGenreSchema, nonEmptyBody: true }),
  genresController.update,
);
router.delete(
  '/:id',
  requireAuth,
  requireRole('admin'),
  validate({ params: idParamSchema }),
  genresController.remove,
);

export default router;
