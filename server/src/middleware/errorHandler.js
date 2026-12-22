import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

export const notFoundHandler = (req, _res, next) => {
  next(new ApiError(404, `Route not found: ${req.originalUrl}`));
};

export const errorHandler = (err, _req, res, _next) => {
  const statusCode = err.statusCode || (err.name === 'SyntaxError' ? 400 : 500);
  const isServerError = statusCode >= 500;

  if (isServerError) {
    console.error('[Error]', err.message);
  }

  const message =
    isServerError && env.isProduction
      ? 'Internal server error'
      : err.message || 'Internal server error';

  const response = {
    success: false,
    message,
  };

  if (err.details) {
    response.details = err.details;
  }

  if (!env.isProduction && err.stack) {
    response.stack = err.stack;
  }

  res.status(statusCode).json(response);
};
