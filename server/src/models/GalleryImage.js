import mongoose from 'mongoose';
import { isValidHttpUrl } from './Setting.js';

const galleryImageSchema = new mongoose.Schema(
  {
    album: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'GalleryAlbum',
      required: true,
      index: true,
    },
    url: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
      validate: {
        validator: isValidHttpUrl,
        message: 'Gallery image URL must be a valid http(s) URL.',
      },
    },
    publicId: {
      type: String,
      required: true,
      trim: true,
      maxlength: 300,
    },
    mediaAsset: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MediaAsset',
      default: null,
    },
    caption: {
      en: { type: String, default: '', trim: true, maxlength: 300 },
      gu: { type: String, default: '', trim: true, maxlength: 450 },
    },
    displayOrder: {
      type: Number,
      default: 0,
      min: 0,
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

galleryImageSchema.index({ album: 1, displayOrder: 1, createdAt: 1 });

export const GalleryImage = mongoose.model('GalleryImage', galleryImageSchema);
