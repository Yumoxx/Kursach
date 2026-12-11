import { Router } from 'express';
import { directorsController } from '../controllers/directors.controller.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireRole } from '../middleware/requireRole.js';
import { validate } from '../middleware/validate.js';
import { idParamSchema } from '../validators/common.schema.js';
import {
  createDirectorSchema,
  directorsQuerySchema,
  updateDirectorSchema,
} from '../validators/directors.schema.js';

const router = Router();

router.get('/', validate({ query: directorsQuerySchema }), directorsController.list);
router.get('/:id', validate({ params: idParamSchema }), directorsController.getById);
router.get('/:id/films', validate({ params: idParamSchema }), directorsController.getFilms);
router.post(
  '/',
  requireAuth,
  requireRole('admin'),
  validate({ body: createDirectorSchema }),
  directorsController.create,
);
router.patch(
  '/:id',
  requireAuth,
  requireRole('admin'),
  validate({ params: idParamSchema, body: updateDirectorSchema, nonEmptyBody: true }),
  directorsController.update,
);
router.delete(
  '/:id',
  requireAuth,
  requireRole('admin'),
  validate({ params: idParamSchema }),
  directorsController.remove,
);

export default router;
