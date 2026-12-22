import mongoose from 'mongoose';
import { sanitizeMetadata } from '../utils/sanitizeLog.js';

/**
 * ActivityLog implements INDEFINITE RETENTION.
 * No TTL index or automated expiry policy may be attached to this collection.
 */
const activityLogSchema = new mongoose.Schema(
  {
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      default: null,
    },
    actorEmail: {
      type: String,
      default: '',
      trim: true,
      lowercase: true,
      maxlength: 254,
    },
    actorRole: {
      type: String,
      default: '',
      trim: true,
      maxlength: 64,
    },
    action: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    resourceType: {
      type: String,
      required: true,
      trim: true,
      maxlength: 64,
    },
    resourceId: {
      type: String,
      default: null,
      maxlength: 128,
    },
    summary: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    ipAddress: {
      type: String,
      default: '',
      maxlength: 128,
    },
    createdAt: {
      type: Date,
      default: Date.now,
      immutable: true,
    },
  },
  {
    versionKey: false,
  }
);

activityLogSchema.pre('validate', function sanitizeActivityMetadata(next) {
  this.metadata = sanitizeMetadata(this.metadata);
  next();
});

activityLogSchema.index({ createdAt: -1 });
activityLogSchema.index({ actor: 1, createdAt: -1 });
activityLogSchema.index({ action: 1, createdAt: -1 });
activityLogSchema.index({ resourceType: 1, resourceId: 1, createdAt: -1 });

export const ActivityLog = mongoose.model('ActivityLog', activityLogSchema);
