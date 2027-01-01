import mongoose from 'mongoose';

export const MEDIA_CATEGORIES = Object.freeze([
  'general',
  'presidents',
  'committee',
  'events',
  'gallery',
  'banners',
]);

const mediaAssetSchema = new mongoose.Schema(
  {
    url: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
    publicId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      maxlength: 300,
    },
    folder: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    category: {
      type: String,
      enum: MEDIA_CATEGORIES,
      default: 'general',
      index: true,
    },
    alt: {
      en: { type: String, default: '', trim: true, maxlength: 200 },
      gu: { type: String, default: '', trim: true, maxlength: 300 },
    },
    caption: {
      en: { type: String, default: '', trim: true, maxlength: 300 },
      gu: { type: String, default: '', trim: true, maxlength: 450 },
    },
    originalFilename: {
      type: String,
      default: '',
      trim: true,
      maxlength: 255,
    },
    mimeType: {
      type: String,
      default: '',
      trim: true,
      maxlength: 64,
    },
    format: {
      type: String,
      default: '',
      trim: true,
      maxlength: 24,
    },
    bytes: {
      type: Number,
      default: 0,
      min: 0,
    },
    width: {
      type: Number,
      default: null,
    },
    height: {
      type: Number,
      default: null,
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      default: null,
    },
    isArchived: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

mediaAssetSchema.index({ category: 1, isArchived: 1, createdAt: -1 });
mediaAssetSchema.index({ isArchived: 1, createdAt: -1 });

export const MediaAsset = mongoose.model('MediaAsset', mediaAssetSchema);
