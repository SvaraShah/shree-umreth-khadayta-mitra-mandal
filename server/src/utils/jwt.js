import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ApiError } from './ApiError.js';

function assertJwtSecretConfigured() {
  if (!env.jwtAccessSecret || env.jwtAccessSecret.length < 32) {
    throw new ApiError(
      500,
      'JWT_ACCESS_SECRET is missing or does not meet minimum length requirements.'
    );
  }
}

export function signAccessToken({ adminId, tokenVersion }) {
  assertJwtSecretConfigured();

  return jwt.sign(
    {
      sub: String(adminId),
      tv: Number(tokenVersion),
    },
    env.jwtAccessSecret,
    {
      algorithm: 'HS256',
      expiresIn: env.jwtAccessExpiresIn,
    }
  );
}

export function verifyAccessToken(token) {
  assertJwtSecretConfigured();

  try {
    return jwt.verify(token, env.jwtAccessSecret, {
      algorithms: ['HS256'],
    });
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      throw new ApiError(401, 'Access token expired.');
    }
    throw new ApiError(401, 'Invalid access token.');
  }
}
