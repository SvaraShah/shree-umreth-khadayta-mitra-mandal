import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverRoot = path.resolve(__dirname, '../..');

dotenv.config({ path: path.join(serverRoot, '.env') });

const parseClientOrigins = (rawOrigins) => {
  if (!rawOrigins || typeof rawOrigins !== 'string') {
    return ['http://localhost:5173'];
  }

  const origins = rawOrigins
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return origins.length > 0 ? origins : ['http://localhost:5173'];
};

const nodeEnv = process.env.NODE_ENV || 'development';
const parsedPort = Number.parseInt(process.env.PORT || '5000', 10);

export const env = {
  port: Number.isNaN(parsedPort) ? 5000 : parsedPort,
  nodeEnv,
  isProduction: nodeEnv === 'production',
  mongodbUri: (process.env.MONGODB_URI || '').trim(),
  clientOrigins: parseClientOrigins(process.env.CLIENT_URL),
};
