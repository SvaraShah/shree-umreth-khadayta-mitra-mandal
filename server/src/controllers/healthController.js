import { env } from '../config/env.js';
import { getDatabaseStatus } from '../config/db.js';

export const getHealthStatus = (_req, res) => {
  res.status(200).json({
    success: true,
    message: 'Server is running',
    environment: env.nodeEnv,
    database: getDatabaseStatus(),
    timestamp: new Date().toISOString(),
  });
};
