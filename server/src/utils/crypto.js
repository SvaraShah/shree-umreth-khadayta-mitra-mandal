import crypto from 'node:crypto';
import bcrypt from 'bcrypt';

export const BCRYPT_COST_FACTOR = 12;

// Precomputed bcrypt hash for constant-time login mitigation when an email is unknown.
const DUMMY_PASSWORD_HASH =
  '$2b$12$C6UzMDM.H6dfI/f/IKcEeO6V2N9W8Q7eY2lW8vH2d2kY8v7M9u9yC';

export function generateOpaqueToken(byteLength = 48) {
  return crypto.randomBytes(byteLength).toString('base64url');
}

export function generateFamilyId() {
  return crypto.randomUUID();
}

export function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

export async function hashPassword(plainPassword) {
  return bcrypt.hash(String(plainPassword), BCRYPT_COST_FACTOR);
}

export async function comparePassword(plainPassword, passwordHash) {
  const targetHash = passwordHash || DUMMY_PASSWORD_HASH;
  return bcrypt.compare(String(plainPassword), targetHash);
}
