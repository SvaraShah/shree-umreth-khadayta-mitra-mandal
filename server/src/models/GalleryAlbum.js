import mongoose from 'mongoose';
import { PAGE_STATUSES } from './Page.js';
import { isValidHttpUrl } from './Setting.js';

const galleryAlbumSchema = new mongoose.Schema(
  {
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
    description: {
      en: { type: String, default: '', trim: true, maxlength: 1500 },
      gu: { type: String, default: '', trim: true, maxlength: 2250 },
    },
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      default: null,
      index: true,
    },
    coverImage: {
      url: {
        type: String,
        default: null,
        trim: true,
        maxlength: 1000,
        validate: {
          validator: (val) => val === null || isValidHttpUrl(val),
          message: 'Cover image URL must be null or a valid http(s) URL.',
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

galleryAlbumSchema.index({ status: 1, displayOrder: 1, createdAt: -1 });

export const GalleryAlbum = mongoose.model('GalleryAlbum', galleryAlbumSchema);
