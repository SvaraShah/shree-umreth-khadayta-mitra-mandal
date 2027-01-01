import mongoose from 'mongoose';
import { PAGE_STATUSES } from './Page.js';

const committeeMembershipSchema = new mongoose.Schema(
  {
    person: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Person',
      required: true,
      index: true,
    },
    committeeTerm: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CommitteeTerm',
      required: true,
      index: true,
    },
    designation: {
      en: {
        type: String,
        required: true,
        trim: true,
        minlength: 1,
        maxlength: 120,
      },
      gu: {
        type: String,
        default: '',
        trim: true,
        maxlength: 180,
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

committeeMembershipSchema.index({ committeeTerm: 1, status: 1, displayOrder: 1 });

export const CommitteeMembership = mongoose.model(
  'CommitteeMembership',
  committeeMembershipSchema
);
