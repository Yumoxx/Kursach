// Что делает? Ловит все ошибки которые не были обработаны в маршрутах и middleware. Отправляет клиенту JSON с кодом ошибки, сообщением и деталями (если есть). Логирует ошибку в консоль. Для ошибок Zod, Prisma и JWT формирует удобные сообщения.
import { ZodError } from 'zod';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

function sendError(res, statusCode, code, message, details) {
  const error = { code, message };
  if (details !== undefined) {
    error.details = details;
  }
  return res.status(statusCode).json({ error });
}

function formatUniqueConstraintMessage(target) {
  if (Array.isArray(target) && target.length > 0) {
    return `Resource with this ${target.join(', ')} already exists`;
  }
  if (typeof target === 'string' && target.length > 0) {
    return `Resource with this ${target} already exists`;
  }
  return 'Resource already exists';
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      field: issue.path.join('.') || 'body',
      message: issue.message,
    }));
    return sendError(res, 400, 'VALIDATION_ERROR', 'Request validation failed', details);
  }

  if (err?.type === 'entity.parse.failed') {
    return sendError(res, 400, 'INVALID_JSON', 'Invalid JSON payload');
  }

  if (err instanceof AppError) {
    return sendError(res, err.statusCode, err.code, err.message, err.details);
  }

  if (err?.name === 'TokenExpiredError') {
    return sendError(res, 401, 'TOKEN_EXPIRED', 'Token has expired');
  }

  if (err?.name === 'JsonWebTokenError' || err?.name === 'NotBeforeError') {
    return sendError(res, 401, 'INVALID_TOKEN', 'Invalid authentication token');
  }

  if (err?.name === 'PrismaClientKnownRequestError') {
    if (err.code === 'P2002') {
      return sendError(res, 409, 'CONFLICT', formatUniqueConstraintMessage(err.meta?.target));
    }
    if (err.code === 'P2025') {
      return sendError(res, 404, 'NOT_FOUND', 'Resource not found');
    }
    if (err.code === 'P2003') {
      return sendError(res, 409, 'RESOURCE_IN_USE', 'Resource is referenced by other records');
    }
  }

  console.error(err);

  const details = env.NODE_ENV === 'development' ? err?.message : undefined;
  return sendError(res, 500, 'INTERNAL_ERROR', 'Internal server error', details);
}
