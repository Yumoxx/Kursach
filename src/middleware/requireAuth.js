// Что делает? Достаёт токен из заголовка Authorization: Bearer и проверяет его. Потом заново загружает пользователя из БД и кладёт его в req.user
import { authService } from '../services/auth.service.js';
import { AppError } from '../utils/AppError.js';
import { verifyToken } from '../utils/jwt.js';

export async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw AppError.unauthorized('Authentication required', 'UNAUTHORIZED');
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    throw AppError.unauthorized('Authentication required', 'UNAUTHORIZED');
  }

  const payload = verifyToken(token);
  const userId = Number(payload.sub);

  if (!Number.isInteger(userId) || userId <= 0) {
    throw AppError.unauthorized('Invalid authentication token', 'INVALID_TOKEN');
  }

  // Re-fetch user from DB so role changes or deletions take effect immediately.
  const user = await authService.findAuthUserById(userId);
  if (!user) {
    throw AppError.unauthorized('Authentication required', 'UNAUTHORIZED');
  }

  req.user = user;
  next();
}
