import mongoose from 'mongoose';
import { ALL_PHASE3_PERMISSIONS, FUTURE_PERMISSIONS, SYSTEM_ROLES } from '../constants/rbac.js';

const ALLOWED_PERMISSIONS = [
  ...ALL_PHASE3_PERMISSIONS,
  ...Object.values(FUTURE_PERMISSIONS),
];

const roleSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      enum: Object.values(SYSTEM_ROLES),
      immutable: true,
      trim: true,
    },
    displayName: {
      en: { type: String, required: true, trim: true, maxlength: 100 },
      gu: { type: String, required: true, trim: true, maxlength: 150 },
    },
    description: {
      en: { type: String, required: true, trim: true, maxlength: 500 },
      gu: { type: String, required: true, trim: true, maxlength: 800 },
    },
    permissions: {
      type: [String],
      required: true,
      default: [],
      validate: {
        validator: (perms) =>
          Array.isArray(perms) &&
          perms.every((permission) => ALLOWED_PERMISSIONS.includes(permission)),
        message: 'Role contains an invalid permission identifier.',
      },
    },
    isSystem: {
      type: Boolean,
      default: true,
      immutable: true,
    },
    lockVersion: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

function preventSystemRoleDeletion(next) {
  next(new Error('System roles are fixed and cannot be deleted.'));
}

roleSchema.pre('deleteOne', preventSystemRoleDeletion);
roleSchema.pre('deleteMany', preventSystemRoleDeletion);
roleSchema.pre('findOneAndDelete', preventSystemRoleDeletion);

export const Role = mongoose.model('Role', roleSchema);
