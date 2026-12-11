import { AppError } from '../utils/AppError.js';
// Проверяет запрос схемами Zod. При ошибке отвечает 400 VALIDATION_ERROR.
export function validate({ body, query, params, nonEmptyBody = false } = {}) {
  return (req, res, next) => {
    try {
      const validated = { ...(req.validated || {}) };

      if (params) {
        validated.params = params.parse(req.params);
      }
      if (query) {
        validated.query = query.parse(req.query);
      }
      if (body) {
        validated.body = body.parse(req.body ?? {});
        if (nonEmptyBody && Object.keys(validated.body).length === 0) {
          throw AppError.badRequest('At least one field must be provided for update', 'EMPTY_UPDATE');
        }
      }

      req.validated = validated;
      next();
    } catch (err) {
      next(err);
    }
  };
}
