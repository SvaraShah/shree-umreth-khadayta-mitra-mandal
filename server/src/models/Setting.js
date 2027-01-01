import mongoose from 'mongoose';
import { inspectUpdateField } from '../utils/mongooseGuards.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidHttpUrl(value) {
  if (typeof value !== 'string') {
    return false;
  }
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 1000) {
    return false;
  }
  if (/^https?:\/\/[^/?#]*@/i.test(trimmed)) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    return (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      Boolean(parsed.hostname) &&
      !parsed.username &&
      !parsed.password
    );
  } catch {
    return false;
  }
}

export const HOMEPAGE_SECTION_KEYS = Object.freeze([
  'leadership',
  'events',
  'announcements',
  'gallery',
  'contactSummary',
]);

function nullableHttpUrlField() {
  return {
    type: String,
    default: null,
    trim: true,
    maxlength: 1000,
    validate: {
      validator: (val) => val === null || isValidHttpUrl(val),
      message: 'URL must be null or a valid http(s) URL.',
    },
  };
}

function nullableBilingualField(maxEn, maxGu) {
  return {
    en: {
      type: String,
      default: null,
      trim: true,
      maxlength: maxEn,
    },
    gu: {
      type: String,
      default: null,
      trim: true,
      maxlength: maxGu,
    },
  };
}

const mediaSlotSchema = new mongoose.Schema(
  {
    url: nullableHttpUrlField(),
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
  { _id: false }
);

const socialLinkSchema = new mongoose.Schema(
  {
    label: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 60,
    },
    url: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
      validate: {
        validator: isValidHttpUrl,
        message: 'Social link URL must use http or https protocol.',
      },
    },
  },
  { _id: false }
);

const settingSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      default: 'site_settings',
      enum: ['site_settings'],
      immutable: true,
      trim: true,
    },
    mandalName: {
      en: { type: String, default: '', trim: true, maxlength: 160 },
      gu: { type: String, default: '', trim: true, maxlength: 240 },
    },
    tagline: {
      en: { type: String, default: '', trim: true, maxlength: 240 },
      gu: { type: String, default: '', trim: true, maxlength: 360 },
    },
    establishmentYear: nullableBilingualField(80, 120),
    officialLogo: {
      type: mediaSlotSchema,
      default: () => ({}),
    },
    heroBanner: {
      type: mediaSlotSchema,
      default: () => ({}),
    },
    aboutImage: {
      type: mediaSlotSchema,
      default: () => ({}),
    },
    bannerImages: {
      heritage: {
        type: mediaSlotSchema,
        default: () => ({}),
      },
      diyas: {
        type: mediaSlotSchema,
        default: () => ({}),
      },
    },
    contact: {
      address: nullableBilingualField(500, 800),
      phone: nullableBilingualField(60, 80),
      email: {
        type: String,
        default: null,
        trim: true,
        lowercase: true,
        maxlength: 254,
        validate: {
          validator: (val) => val === null || EMAIL_REGEX.test(val),
          message: 'Contact email must be null or a valid email address.',
        },
      },
      officeHours: nullableBilingualField(200, 300),
      googleMapsUrl: nullableHttpUrlField(),
      socialLinks: {
        type: [socialLinkSchema],
        default: [],
        validate: {
          validator: (links) => Array.isArray(links) && links.length <= 10,
          message: 'Cannot store more than 10 social links.',
        },
      },
    },
    homepage: {
      heroEyebrow: {
        en: { type: String, default: '', trim: true, maxlength: 80 },
        gu: { type: String, default: '', trim: true, maxlength: 120 },
      },
      heroTitle: {
        en: { type: String, default: '', trim: true, maxlength: 160 },
        gu: { type: String, default: '', trim: true, maxlength: 240 },
      },
      heroSubtitle: {
        en: { type: String, default: '', trim: true, maxlength: 300 },
        gu: { type: String, default: '', trim: true, maxlength: 450 },
      },
      heroPrimaryCtaLabel: {
        en: { type: String, default: '', trim: true, maxlength: 60 },
        gu: { type: String, default: '', trim: true, maxlength: 90 },
      },
      heroSecondaryCtaLabel: {
        en: { type: String, default: '', trim: true, maxlength: 60 },
        gu: { type: String, default: '', trim: true, maxlength: 90 },
      },
      introEyebrow: {
        en: { type: String, default: '', trim: true, maxlength: 80 },
        gu: { type: String, default: '', trim: true, maxlength: 120 },
      },
      introTitle: {
        en: { type: String, default: '', trim: true, maxlength: 160 },
        gu: { type: String, default: '', trim: true, maxlength: 240 },
      },
      introDescription: {
        en: { type: String, default: '', trim: true, maxlength: 1500 },
        gu: { type: String, default: '', trim: true, maxlength: 2250 },
      },
      valuesEyebrow: {
        en: { type: String, default: '', trim: true, maxlength: 80 },
        gu: { type: String, default: '', trim: true, maxlength: 120 },
      },
      valuesTitle: {
        en: { type: String, default: '', trim: true, maxlength: 160 },
        gu: { type: String, default: '', trim: true, maxlength: 240 },
      },
      valuesDescription: {
        en: { type: String, default: '', trim: true, maxlength: 300 },
        gu: { type: String, default: '', trim: true, maxlength: 450 },
      },
      sectionsVisibility: {
        leadership: { type: Boolean, default: true },
        events: { type: Boolean, default: true },
        announcements: { type: Boolean, default: true },
        gallery: { type: Boolean, default: true },
        contactSummary: { type: Boolean, default: true },
      },
      sectionOrder: {
        type: [String],
        default: () => [...HOMEPAGE_SECTION_KEYS],
      },
    },
    seo: {
      defaultMetaTitle: {
        en: { type: String, default: '', trim: true, maxlength: 160 },
        gu: { type: String, default: '', trim: true, maxlength: 240 },
      },
      defaultMetaDescription: {
        en: { type: String, default: '', trim: true, maxlength: 320 },
        gu: { type: String, default: '', trim: true, maxlength: 480 },
      },
      keywords: {
        en: { type: String, default: '', trim: true, maxlength: 300 },
        gu: { type: String, default: '', trim: true, maxlength: 450 },
      },
      ogImage: {
        type: mediaSlotSchema,
        default: () => ({}),
      },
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

function rejectSingletonDelete(next) {
  next(new Error('Singleton settings document cannot be deleted.'));
}

settingSchema.pre(
  'deleteOne',
  { document: true, query: false },
  rejectSingletonDelete
);
settingSchema.pre(
  ['deleteOne', 'deleteMany'],
  { document: false, query: true },
  rejectSingletonDelete
);
settingSchema.pre('findOneAndDelete', rejectSingletonDelete);

settingSchema.pre(
  ['updateOne', 'updateMany', 'findOneAndUpdate', 'replaceOne'],
  function guardSingletonKeyUpdate(next) {
    const update = this.getUpdate();
    const keyInfo = inspectUpdateField(update, 'key');
    if (keyInfo.touched || this.op === 'replaceOne') {
      next(new Error('Singleton settings key cannot be modified or unset.'));
      return;
    }
    next();
  }
);

export const Setting = mongoose.model('Setting', settingSchema);
