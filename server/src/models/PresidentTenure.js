import mongoose from 'mongoose';
import { PAGE_STATUSES } from './Page.js';

const presidentTenureSchema = new mongoose.Schema(
  {
    person: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Person',
      required: true,
      index: true,
    },
    fromYear: {
      type: Number,
      required: true,
      min: 1800,
      max: 2100,
    },
    toYear: {
      type: Number,
      default: null,
      min: 1800,
      max: 2100,
      validate: {
        validator(val) {
          return val === null || val >= this.fromYear;
        },
        message: 'End year must be null or greater than or equal to start year.',
      },
    },
    achievements: {
      en: { type: String, default: '', trim: true, maxlength: 3000 },
      gu: { type: String, default: '', trim: true, maxlength: 4500 },
    },
    displayOrder: {
      type: Number,
      default: 0,
      min: 0,
    },
    status: {
      type: String,
      enum: PAGE_STATUSES,
      default: 'draft',
      required: true,
      index: true,
    },
    publishedAt: {
      type: Date,
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      default: null,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      default: null,
    },
    version: {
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

presidentTenureSchema.index({ status: 1, fromYear: -1, displayOrder: 1 });

export const PresidentTenure = mongoose.model(
  'PresidentTenure',
  presidentTenureSchema
);
