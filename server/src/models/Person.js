import mongoose from 'mongoose';
import { isValidHttpUrl } from './Setting.js';

const personSchema = new mongoose.Schema(
  {
    fullName: {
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
    biography: {
      en: { type: String, default: '', trim: true, maxlength: 3000 },
      gu: { type: String, default: '', trim: true, maxlength: 4500 },
    },
    photo: {
      url: {
        type: String,
        default: null,
        trim: true,
        maxlength: 1000,
        validate: {
          validator: (val) => val === null || isValidHttpUrl(val),
          message: 'Photo URL must be null or a valid http(s) URL.',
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
    isDeleted: {
      type: Boolean,
      default: false,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
    deletedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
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

personSchema.index({ isDeleted: 1, 'fullName.en': 1 });

export const Person = mongoose.model('Person', personSchema);
