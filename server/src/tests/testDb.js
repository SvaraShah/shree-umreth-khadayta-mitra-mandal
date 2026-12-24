import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { createApp } from '../app.js';
import { createAuthRateLimiters } from '../middleware/rateLimiters.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { Admin } from '../models/Admin.js';
import { Enquiry } from '../models/Enquiry.js';
import { EnquirySubmissionLock } from '../models/EnquirySubmissionLock.js';
import { Page } from '../models/Page.js';
import { PasswordResetToken } from '../models/PasswordResetToken.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { Setting } from '../models/Setting.js';
import { seedRoles } from '../scripts/seed.js';
import { hashPassword } from '../utils/crypto.js';

let replSet = null;

export async function startTestDatabase() {
  replSet = await MongoMemoryReplSet.create({
    replSet: {
      count: 1,
      storageEngine: 'wiredTiger',
    },
  });

  const uri = replSet.getUri();
  await mongoose.connect(uri);
  await Promise.all([
    Admin.init(),
    RefreshToken.init(),
    PasswordResetToken.init(),
    ActivityLog.init(),
    Setting.init(),
    Page.init(),
    Enquiry.init(),
    EnquirySubmissionLock.init(),
  ]);
  await seedRoles();
}

export async function stopTestDatabase() {
  await mongoose.disconnect();
  if (replSet) {
    await replSet.stop();
    replSet = null;
  }
}

export async function resetTestDatabase() {
  await Promise.all([
    Admin.deleteMany({}),
    RefreshToken.deleteMany({}),
    PasswordResetToken.deleteMany({}),
    ActivityLog.deleteMany({}),
    // Native collection cleanup resets singleton/system collections without
    // weakening Mongoose model-level deletion protections.
    Setting.collection.deleteMany({}),
    Page.collection.deleteMany({}),
    Enquiry.deleteMany({}),
    EnquirySubmissionLock.deleteMany({}),
  ]);
  return seedRoles();
}

export function createIsolatedApp(options = {}) {
  return createApp({
    authRateLimiters: createAuthRateLimiters(),
    ...options,
  });
}

export async function createTestAdmin({
  fullName = 'Test Admin',
  email = 'admin@test.local',
  password = 'StrongPassword!123',
  roleId,
  isActive = true,
  onboardingStatus = 'completed',
  tokenVersion = 0,
}) {
  const passwordHash = await hashPassword(password);
  return Admin.create({
    fullName,
    email,
    passwordHash,
    role: roleId,
    isActive,
    onboardingStatus,
    tokenVersion,
  });
}
