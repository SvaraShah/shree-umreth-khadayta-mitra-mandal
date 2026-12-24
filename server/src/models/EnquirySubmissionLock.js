import mongoose from 'mongoose';

const DEFAULT_LOCK_RETENTION_MS = 15 * 60 * 1000;

const enquirySubmissionLockSchema = new mongoose.Schema(
  {
    submissionHash: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      minlength: 64,
      maxlength: 64,
      match: [
        /^[a-f0-9]{64}$/,
        'Submission hash must be a 64-character lowercase hexadecimal SHA-256 digest.',
      ],
    },
    lastSubmittedAt: {
      type: Date,
      default: null,
    },
    pendingToken: {
      type: String,
      default: null,
    },
    pendingExpiresAt: {
      type: Date,
      default: null,
    },
    lockVersion: {
      type: Number,
      default: 0,
      min: 0,
    },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + DEFAULT_LOCK_RETENTION_MS),
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// TTL cleanup applies strictly to this ephemeral duplicate-suppression guard,
// keeping permanent Enquiries and ActivityLogs completely retention-exempt.
enquirySubmissionLockSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const EnquirySubmissionLock = mongoose.model(
  'EnquirySubmissionLock',
  enquirySubmissionLockSchema
);
