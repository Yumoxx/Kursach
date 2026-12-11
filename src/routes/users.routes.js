import { Router } from 'express';
import { usersController } from '../controllers/users.controller.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireRole } from '../middleware/requireRole.js';
import { validate } from '../middleware/validate.js';
import { idParamSchema } from '../validators/common.schema.js';
import { updateUserRoleSchema, usersQuerySchema } from '../validators/users.schema.js';

const router = Router();

router.get(
  '/',
  requireAuth,
  requireRole('admin'),
  validate({ query: usersQuerySchema }),
  usersController.list,
);
router.patch(
  '/:id/role',
  requireAuth,
  requireRole('admin'),
  validate({ params: idParamSchema, body: updateUserRoleSchema }),
  usersController.updateRole,
);
router.delete(
  '/:id',
  requireAuth,
  requireRole('admin'),
  validate({ params: idParamSchema }),
  usersController.remove,
);

export default router;
