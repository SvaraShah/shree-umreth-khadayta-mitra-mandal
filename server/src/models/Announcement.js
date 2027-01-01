import mongoose from 'mongoose';
import { PAGE_STATUSES, SLUG_REGEX } from './Page.js';
import { isValidHttpUrl } from './Setting.js';

const announcementSchema = new mongoose.Schema(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      minlength: 2,
      maxlength: 80,
      match: [SLUG_REGEX, 'Slug must use lowercase letters, numbers, and hyphens.'],
    },
    title: {
      en: {
        type: String,
        required: true,
        trim: true,
        minlength: 1,
        maxlength: 160,
      },
      gu: {
        type: String,
        default: '',
        trim: true,
        maxlength: 240,
      },
    },
    summary: {
      en: { type: String, default: '', trim: true, maxlength: 500 },
      gu: { type: String, default: '', trim: true, maxlength: 750 },
    },
    description: {
      en: { type: String, default: '', trim: true, maxlength: 5000 },
      gu: { type: String, default: '', trim: true, maxlength: 7500 },
    },
    featuredImage: {
      url: {
        type: String,
        default: null,
        trim: true,
        maxlength: 1000,
        validate: {
          validator: (val) => val === null || isValidHttpUrl(val),
          message: 'Featured image URL must be null or a valid http(s) URL.',
        },
      },
      publicId: {
        type: String,
        default: null,
        trim: true,
        maxlength: 300,
      },
      alt: {
        en: { type: String, default: '', trim: true, maxlength: 200 },
        gu: { type: String, default: '', trim: true, maxlength: 300 },
      },
    },
    priority: {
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
      index: true,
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

announcementSchema.index({ status: 1, priority: -1, publishedAt: -1 });

export const Announcement = mongoose.model('Announcement', announcementSchema);
