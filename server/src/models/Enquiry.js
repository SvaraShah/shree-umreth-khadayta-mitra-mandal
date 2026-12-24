import crypto from 'node:crypto';
import mongoose from 'mongoose';

export const ENQUIRY_STATUSES = Object.freeze([
  'new',
  'in_review',
  'resolved',
  'archived',
]);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[+\d\s()-]{7,20}$/;

export function computeEnquirySubmissionHash({ email, subject, message }) {
  const normalized = [
    String(email || '').trim().toLowerCase(),
    String(subject || '').trim(),
    String(message || '').trim(),
  ].join('|');

  return crypto.createHash('sha256').update(normalized).digest('hex');
}

const enquirySchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
      match: [EMAIL_REGEX, 'Please provide a valid email address.'],
    },
    phone: {
      type: String,
      trim: true,
      default: '',
      maxlength: 20,
      validate: {
        validator: (val) => {
          if (!val) return true;
          const digitsCount = val.replace(/\D/g, '').length;
          return (
            PHONE_REGEX.test(val) && digitsCount >= 7 && digitsCount <= 15
          );
        },
        message: 'Please provide a valid phone number.',
      },
    },
    subject: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 200,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 3000,
    },
    status: {
      type: String,
      enum: ENQUIRY_STATUSES,
      default: 'new',
      required: true,
    },
    adminNotes: {
      type: String,
      trim: true,
      default: '',
      maxlength: 2000,
    },
    handledBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      default: null,
    },
    submissionHash: {
      type: String,
      required: true,
      trim: true,
      minlength: 64,
      maxlength: 64,
      match: [
        /^[a-f0-9]{64}$/,
        'Submission hash must be a 64-character lowercase hexadecimal SHA-256 digest.',
      ],
      select: false,
    },
    ipAddress: {
      type: String,
      trim: true,
      default: '',
      maxlength: 128,
      select: false,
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
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.submissionHash;
        delete ret.ipAddress;
        return ret;
      },
    },
    toObject: {
      transform: (_doc, ret) => {
        delete ret.submissionHash;
        delete ret.ipAddress;
        return ret;
      },
    },
  }
);

enquirySchema.pre('validate', function populateSubmissionHash(next) {
  if (!this.submissionHash && this.email && this.subject && this.message) {
    this.submissionHash = computeEnquirySubmissionHash({
      email: this.email,
      subject: this.subject,
      message: this.message,
    });
  }
  next();
});

enquirySchema.index({ status: 1, createdAt: -1 });
enquirySchema.index({ handledBy: 1, status: 1 });
enquirySchema.index({ submissionHash: 1, createdAt: -1 });
enquirySchema.index({ createdAt: -1 });

export const Enquiry = mongoose.model('Enquiry', enquirySchema);
