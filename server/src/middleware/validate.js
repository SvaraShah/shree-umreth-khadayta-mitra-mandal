import { ApiError } from '../utils/ApiError.js';

function formatZodIssues(issues) {
  return issues.map((issue) => ({
    field: issue.path.join('.') || 'root',
    message: issue.message,
  }));
}

export function validateRequest({ body, query, params } = {}) {
  return (req, _res, next) => {
    const errors = [];
    req.validated = req.validated || {};

    if (params) {
      const result = params.safeParse(req.params);
      if (!result.success) {
        errors.push(...formatZodIssues(result.error.issues));
      } else {
        req.params = result.data;
        req.validated.params = result.data;
      }
    }

    if (query) {
      const result = query.safeParse(req.query);
      if (!result.success) {
        errors.push(...formatZodIssues(result.error.issues));
      } else {
        req.validated.query = result.data;
      }
    }

    if (body) {
      const result = body.safeParse(req.body);
      if (!result.success) {
        errors.push(...formatZodIssues(result.error.issues));
      } else {
        req.body = result.data;
        req.validated.body = result.data;
      }
    }

    if (errors.length > 0) {
      return next(new ApiError(400, 'Request validation failed.', errors));
    }

    return next();
  };
}
