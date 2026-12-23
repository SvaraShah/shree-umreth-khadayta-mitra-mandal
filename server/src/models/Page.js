import mongoose from 'mongoose';

export const PAGE_STATUSES = Object.freeze([
  'draft',
  'published',
  'unpublished',
  'archived',
]);

export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const initiativeSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 60,
    },
    title: {
      en: { type: String, default: '', trim: true, maxlength: 160 },
      gu: { type: String, default: '', trim: true, maxlength: 240 },
    },
    description: {
      en: { type: String, default: '', trim: true, maxlength: 1200 },
      gu: { type: String, default: '', trim: true, maxlength: 1800 },
    },
    displayOrder: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { _id: false }
);

function bilingualTextField(maxEn, maxGu, defaultValue = '') {
  return {
    en: {
      type: String,
      default: defaultValue,
      trim: true,
      maxlength: maxEn,
    },
    gu: {
      type: String,
      default: defaultValue,
      trim: true,
      maxlength: maxGu,
    },
  };
}

const pageSchema = new mongoose.Schema(
  {
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      minlength: 2,
      maxlength: 80,
      match: [
        SLUG_REGEX,
        'Slug must contain lowercase alphanumeric words separated by hyphens.',
      ],
    },
    status: {
      type: String,
      enum: PAGE_STATUSES,
      default: 'draft',
      required: true,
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
    subtitle: bilingualTextField(300, 450, ''),
    introduction: bilingualTextField(2000, 3000, ''),
    history: bilingualTextField(5000, 7500, ''),
    establishmentYear: bilingualTextField(80, 120, null),
    vision: bilingualTextField(2000, 3000, ''),
    mission: bilingualTextField(2000, 3000, ''),
    values: bilingualTextField(1000, 1500, ''),
    initiatives: {
      type: [initiativeSchema],
      default: [],
      validate: {
        validator: (items) => Array.isArray(items) && items.length <= 12,
        message: 'Cannot store more than 12 initiatives on a page.',
      },
    },
    isSystem: {
      type: Boolean,
      default: false,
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
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

function hasNonEmptyText(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

pageSchema.pre('validate', function validatePageLifecycle(next) {
  if ((this.isSystem || this.slug === 'about') && this.isDeleted) {
    this.invalidate('isDeleted', 'Core system pages cannot be deleted.');
  }

  if (!this.isDeleted && this.status === 'published') {
    const requiredBilingualPairs = [
      ['title', this.title],
      ['introduction', this.introduction],
    ];

    if (this.slug === 'about') {
      requiredBilingualPairs.push(
        ['history', this.history],
        ['vision', this.vision],
        ['mission', this.mission],
        ['values', this.values]
      );
    }

    for (const [fieldName, fieldValue] of requiredBilingualPairs) {
      if (!hasNonEmptyText(fieldValue?.en)) {
        this.invalidate(
          `${fieldName}.en`,
          `${fieldName}.en is required before publishing.`
        );
      }
      if (!hasNonEmptyText(fieldValue?.gu)) {
        this.invalidate(
          `${fieldName}.gu`,
          `${fieldName}.gu is required before publishing.`
        );
      }
    }

    if (Array.isArray(this.initiatives)) {
      this.initiatives.forEach((initiative, index) => {
        if (!hasNonEmptyText(initiative?.title?.en)) {
          this.invalidate(
            `initiatives.${index}.title.en`,
            'Initiative English title is required before publishing.'
          );
        }
        if (!hasNonEmptyText(initiative?.title?.gu)) {
          this.invalidate(
            `initiatives.${index}.title.gu`,
            'Initiative Gujarati title is required before publishing.'
          );
        }
        if (!hasNonEmptyText(initiative?.description?.en)) {
          this.invalidate(
            `initiatives.${index}.description.en`,
            'Initiative English description is required before publishing.'
          );
        }
        if (!hasNonEmptyText(initiative?.description?.gu)) {
          this.invalidate(
            `initiatives.${index}.description.gu`,
            'Initiative Gujarati description is required before publishing.'
          );
        }
      });
    }
  }

  next();
});

pageSchema.pre(
  'deleteOne',
  { document: true, query: false },
  function protectCoreSystemPageDelete(next) {
    if (this.isSystem || this.slug === 'about') {
      next(new Error('Core system pages cannot be deleted.'));
      return;
    }
    next();
  }
);

pageSchema.index(
  { slug: 1 },
  {
    unique: true,
    partialFilterExpression: { isDeleted: false },
  }
);
pageSchema.index({ status: 1, isDeleted: 1, updatedAt: -1 });

export const Page = mongoose.model('Page', pageSchema);
