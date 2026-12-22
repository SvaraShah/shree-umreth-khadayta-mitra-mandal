import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { defaultAuthRateLimiters } from './middleware/rateLimiters.js';
import { createApiRoutes } from './routes/index.js';
import { ApiError } from './utils/ApiError.js';

export function createApp({ authRateLimiters = defaultAuthRateLimiters } = {}) {
  const app = express();

  if (env.trustProxy !== false) {
    app.set('trust proxy', env.trustProxy);
  }

  app.use(helmet());

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || env.clientOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new ApiError(403, 'Origin not allowed by CORS'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    })
  );

  app.use(cookieParser());
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: true, limit: '100kb' }));

  app.use('/api', createApiRoutes(authRateLimiters));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export default createApp();
