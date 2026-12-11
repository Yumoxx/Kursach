import { authService } from '../services/auth.service.js';

async function register(req, res) {
  const user = await authService.register(req.validated.body);
  res.status(201).json({ data: user });
}

async function login(req, res) {
  const result = await authService.login(req.validated.body);
  res.status(200).json({ data: result });
}

async function me(req, res) {
  const user = await authService.me(req.user.id);
  res.status(200).json({ data: user });
}

export const authController = {
  register,
  login,
  me,
};
