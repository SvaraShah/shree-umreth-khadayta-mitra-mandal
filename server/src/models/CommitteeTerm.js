import mongoose from 'mongoose';
import { PAGE_STATUSES } from './Page.js';
import { isValidHttpUrl } from './Setting.js';

const committeeTermSchema = new mongoose.Schema(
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
    isCurrent: {
      type: Boolean,
      default: false,
      index: true,
    },
    groupPhoto: {
      url: {
        type: String,
        default: null,
        trim: true,
        maxlength: 1000,
        validate: {
          validator: (val) => val === null || isValidHttpUrl(val),
          message: 'Group photo URL must be null or a valid http(s) URL.',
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

committeeTermSchema.index({ status: 1, isCurrent: -1, fromYear: -1 });

export const CommitteeTerm = mongoose.model(
  'CommitteeTerm',
  committeeTermSchema
);
