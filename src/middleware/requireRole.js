import { AppError } from '../utils/AppError.js';

// Проверяет Роль без токена 401, с не той ролью 203
  export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(AppError.unauthorized('Authentication required', 'UNAUTHORIZED'));
    }

    if (!roles.includes(req.user.role)) {
      return next(AppError.forbidden('You do not have permission to perform this action', 'FORBIDDEN'));
    }

    return next();
  };
}
