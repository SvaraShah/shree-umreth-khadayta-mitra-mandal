import mongoose from 'mongoose';
import { inspectUpdateField } from '../utils/mongooseGuards.js';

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
    seo: {
      metaTitle: bilingualTextField(160, 240, ''),
      metaDescription: bilingualTextField(320, 480, ''),
      ogImage: {
        url: { type: String, default: null, trim: true, maxlength: 1000 },
        publicId: { type: String, default: null, trim: true, maxlength: 300 },
        alt: bilingualTextField(200, 300, ''),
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

function hasNonEmptyText(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

const PROTECTED_PAGE_FILTER = Object.freeze({
  $or: [{ isSystem: true }, { slug: 'about' }],
});

const PUBLISH_REQUIRED_FIELDS = Object.freeze([
  'title',
  'introduction',
  'history',
  'vision',
  'mission',
  'values',
  'initiatives',
]);

pageSchema.post('init', function trackOriginalSystemIdentity() {
  this.$locals = this.$locals || {};
  this.$locals.originalIsSystem = Boolean(this.isSystem);
  this.$locals.originalSlug = this.slug;
});

pageSchema.pre('validate', function validatePageLifecycle(next) {
  const wasProtected =
    Boolean(this.$locals?.originalIsSystem) ||
    this.$locals?.originalSlug === 'about';
  const isProtectedNow = Boolean(this.isSystem) || this.slug === 'about';

  if ((wasProtected || isProtectedNow) && this.isDeleted) {
    this.invalidate('isDeleted', 'Core system pages cannot be deleted.');
  }

  if (!this.isNew && wasProtected) {
    if (this.isModified('isSystem') && !this.isSystem) {
      this.invalidate(
        'isSystem',
        'System protection cannot be removed from a protected page.'
      );
    }
    if (this.isModified('slug') && this.slug !== this.$locals.originalSlug) {
      this.invalidate('slug', 'Protected page slug cannot be modified.');
    }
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
    if (
      this.isSystem ||
      this.slug === 'about' ||
      this.$locals?.originalIsSystem ||
      this.$locals?.originalSlug === 'about'
    ) {
      next(new Error('Core system pages cannot be deleted.'));
      return;
    }
    next();
  }
);

async function guardProtectedPageQueryDelete() {
  const filter = this.getFilter() || {};
  const protectedMatch = await this.model.exists({
    $and: [filter, PROTECTED_PAGE_FILTER],
  });
  if (protectedMatch) {
    throw new Error('Core system pages cannot be deleted.');
  }
}

pageSchema.pre(
  ['deleteOne', 'deleteMany'],
  { document: false, query: true },
  guardProtectedPageQueryDelete
);
pageSchema.pre('findOneAndDelete', guardProtectedPageQueryDelete);

pageSchema.pre(
  ['updateOne', 'updateMany', 'findOneAndUpdate', 'replaceOne'],
  async function guardPageQueryUpdates() {
    const update = this.getUpdate();
    const filter = this.getFilter() || {};

    if (this.op === 'replaceOne') {
      const protectedOrPublished = await this.model.exists({
        $and: [
          filter,
          { $or: [PROTECTED_PAGE_FILTER, { status: 'published' }] },
        ],
      });
      if (protectedOrPublished || update?.status === 'published') {
        throw new Error(
          'replaceOne is disallowed on protected or published pages; use save().'
        );
      }
      return;
    }

    const statusInfo = inspectUpdateField(update, 'status', {
      includeSetOnInsert: true,
    });
    if (statusInfo.touched) {
      if (statusInfo.isPipeline) {
        throw new Error(
          'Query-based status updates via aggregation pipelines are not allowed; load the document and call save().'
        );
      }
      if (
        statusInfo.unsetOrRenamed ||
        statusInfo.values.some((val) => val === 'published')
      ) {
        throw new Error(
          'Query-based publication is not allowed. Load the document and call save() to enforce completeness validation.'
        );
      }
    }

    const activeStatusInfo = inspectUpdateField(update, 'status', {
      includeSetOnInsert: false,
    });
    const transitionsOutOfPublished =
      activeStatusInfo.touched &&
      !activeStatusInfo.unsetOrRenamed &&
      activeStatusInfo.values.length > 0 &&
      activeStatusInfo.values.every(
        (val) =>
          typeof val === 'string' &&
          PAGE_STATUSES.includes(val) &&
          val !== 'published'
      );

    if (!transitionsOutOfPublished) {
      const touchesRequiredContent =
        statusInfo.unsafePipelineStage ||
        PUBLISH_REQUIRED_FIELDS.some(
          (field) => inspectUpdateField(update, field).touched
        );

      if (touchesRequiredContent) {
        const publishedMatch = await this.model.exists({
          $and: [filter, { status: 'published' }],
        });
        if (publishedMatch) {
          throw new Error(
            'Published page content must be updated via document save() to preserve completeness validation.'
          );
        }
      }
    }

    const isDeletedInfo = inspectUpdateField(update, 'isDeleted');
    const slugInfo = inspectUpdateField(update, 'slug');
    const isSystemInfo = inspectUpdateField(update, 'isSystem');

    const attemptsDeleteViaUpdate =
      isDeletedInfo.touched &&
      (isDeletedInfo.isPipeline ||
        isDeletedInfo.unsetOrRenamed ||
        isDeletedInfo.values.some((val) => val !== false));

    const attemptsIdentityMutation =
      slugInfo.touched || isSystemInfo.touched || isDeletedInfo.unsafePipelineStage;

    if (attemptsDeleteViaUpdate || attemptsIdentityMutation) {
      const protectedMatch = await this.model.exists({
        $and: [filter, PROTECTED_PAGE_FILTER],
      });
      if (protectedMatch) {
        throw new Error(
          'Core system pages cannot be deleted or have slug or isSystem modified.'
        );
      }
    }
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
