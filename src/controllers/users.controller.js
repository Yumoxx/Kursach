import { usersService } from '../services/users.service.js';

async function list(req, res) {
  const result = await usersService.list(req.validated.query);
  res.status(200).json(result);
}

async function updateRole(req, res) {
  const user = await usersService.updateRole(
    req.validated.params.id,
    req.user.id,
    req.validated.body.role,
  );
  res.status(200).json({ data: user });
}

async function remove(req, res) {
  const result = await usersService.remove(req.validated.params.id, req.user.id);
  res.status(200).json({ data: result });
}

export const usersController = {
  list,
  updateRole,
  remove,
};
