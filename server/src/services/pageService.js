import mongoose from 'mongoose';
import { PERMISSIONS } from '../constants/rbac.js';
import { Page } from '../models/Page.js';
import { ApiError } from '../utils/ApiError.js';
import { runWithTransaction } from '../utils/dbTransaction.js';
import { escapeRegExp } from '../utils/regex.js';
import { recordActivity } from './activityLogService.js';

const PENDING_VERIFICATION_TEXT = Object.freeze({
  en: 'Pending official verification from the Mandal',
  gu: 'મંડળ તરફથી સત્તાવાર ચકાસણી બાકી',
});

const ALLOWED_STATUS_TRANSITIONS = Object.freeze({
  draft: new Set(['draft', 'published', 'archived']),
  published: new Set(['published', 'unpublished', 'archived']),
  unpublished: new Set(['unpublished', 'published', 'archived']),
  archived: new Set(['archived', 'draft', 'unpublished']),
});

function formatMongooseValidationError(error) {
  const details = Object.values(error.errors || {}).map((issue) => ({
    field: issue.path || 'page',
    message: issue.message || 'Validation failed.',
  }));
  return new ApiError(400, 'Page validation failed.', details);
}

function normalizeVerifiedLanguageValue(value, pendingPlaceholder) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed === pendingPlaceholder) {
    return null;
  }
  return trimmed;
}

function serializeInitiatives(initiatives) {
  if (!Array.isArray(initiatives)) return [];
  return [...initiatives]
    .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
    .map((item, idx) => ({
      key: item.key,
      title: {
        en: item.title?.en ?? '',
        gu: item.title?.gu ?? '',
      },
      description: {
        en: item.description?.en ?? '',
        gu: item.description?.gu ?? '',
      },
      displayOrder: item.displayOrder ?? idx,
    }));
}

function serializeAdminSummary(adminRef) {
  if (!adminRef || typeof adminRef !== 'object' || !adminRef._id) {
    return null;
  }
  return {
    id: adminRef._id.toString(),
    fullName: adminRef.fullName,
    email: adminRef.email,
  };
}

export function serializePublicPage(page) {
  const enYear = normalizeVerifiedLanguageValue(
    page.establishmentYear?.en,
    PENDING_VERIFICATION_TEXT.en
  );
  const guYear = normalizeVerifiedLanguageValue(
    page.establishmentYear?.gu,
    PENDING_VERIFICATION_TEXT.gu
  );

  return {
    slug: page.slug,
    title: {
      en: page.title?.en ?? '',
      gu: page.title?.gu ?? '',
    },
    subtitle: {
      en: page.subtitle?.en ?? '',
      gu: page.subtitle?.gu ?? '',
    },
    introduction: {
      en: page.introduction?.en ?? '',
      gu: page.introduction?.gu ?? '',
    },
    history: {
      en: page.history?.en ?? '',
      gu: page.history?.gu ?? '',
    },
    establishmentYear:
      enYear || guYear ? { en: enYear, gu: guYear } : null,
    vision: {
      en: page.vision?.en ?? '',
      gu: page.vision?.gu ?? '',
    },
    mission: {
      en: page.mission?.en ?? '',
      gu: page.mission?.gu ?? '',
    },
    values: {
      en: page.values?.en ?? '',
      gu: page.values?.gu ?? '',
    },
    initiatives: serializeInitiatives(page.initiatives),
    seo: {
      metaTitle: {
        en: page.seo?.metaTitle?.en ?? '',
        gu: page.seo?.metaTitle?.gu ?? '',
      },
      metaDescription: {
        en: page.seo?.metaDescription?.en ?? '',
        gu: page.seo?.metaDescription?.gu ?? '',
      },
      ogImage: {
        url: page.seo?.ogImage?.url ?? null,
        alt: {
          en: page.seo?.ogImage?.alt?.en ?? '',
          gu: page.seo?.ogImage?.alt?.gu ?? '',
        },
      },
    },
    publishedAt: page.publishedAt || null,
  };
}

export function serializeAdminPage(page) {
  return {
    id: page._id.toString(),
    slug: page.slug,
    status: page.status,
    version: page.version ?? 0,
    title: {
      en: page.title?.en ?? '',
      gu: page.title?.gu ?? '',
    },
    subtitle: {
      en: page.subtitle?.en ?? '',
      gu: page.subtitle?.gu ?? '',
    },
    introduction: {
      en: page.introduction?.en ?? '',
      gu: page.introduction?.gu ?? '',
    },
    history: {
      en: page.history?.en ?? '',
      gu: page.history?.gu ?? '',
    },
    establishmentYear: {
      en: page.establishmentYear?.en ?? null,
      gu: page.establishmentYear?.gu ?? null,
    },
    vision: {
      en: page.vision?.en ?? '',
      gu: page.vision?.gu ?? '',
    },
    mission: {
      en: page.mission?.en ?? '',
      gu: page.mission?.gu ?? '',
    },
    values: {
      en: page.values?.en ?? '',
      gu: page.values?.gu ?? '',
    },
    initiatives: serializeInitiatives(page.initiatives),
    seo: {
      metaTitle: {
        en: page.seo?.metaTitle?.en ?? '',
        gu: page.seo?.metaTitle?.gu ?? '',
      },
      metaDescription: {
        en: page.seo?.metaDescription?.en ?? '',
        gu: page.seo?.metaDescription?.gu ?? '',
      },
      ogImage: {
        url: page.seo?.ogImage?.url ?? null,
        publicId: page.seo?.ogImage?.publicId ?? null,
        alt: {
          en: page.seo?.ogImage?.alt?.en ?? '',
          gu: page.seo?.ogImage?.alt?.gu ?? '',
        },
      },
    },
    isSystem: Boolean(page.isSystem),
    isDeleted: Boolean(page.isDeleted),
    deletedAt: page.deletedAt || null,
    deletedBy: serializeAdminSummary(page.deletedBy),
    publishedAt: page.publishedAt || null,
    createdBy: serializeAdminSummary(page.createdBy),
    updatedBy: serializeAdminSummary(page.updatedBy),
    createdAt: page.createdAt || null,
    updatedAt: page.updatedAt || null,
  };
}

function ensureNestedBilingualObjects(pageDoc) {
  pageDoc.title ??= {};
  pageDoc.subtitle ??= {};
  pageDoc.introduction ??= {};
  pageDoc.history ??= {};
  pageDoc.establishmentYear ??= { en: null, gu: null };
  pageDoc.vision ??= {};
  pageDoc.mission ??= {};
  pageDoc.values ??= {};
  pageDoc.seo ??= {};
  pageDoc.seo.metaTitle ??= {};
  pageDoc.seo.metaDescription ??= {};
  pageDoc.seo.ogImage ??= { url: null, publicId: null, alt: {} };
  pageDoc.seo.ogImage.alt ??= {};
}

function applyBilingualPatch(targetObj, patchObj, prefix, updatedFields) {
  if (!patchObj) return;
  if (patchObj.en !== undefined) {
    targetObj.en = patchObj.en;
    updatedFields.push(`${prefix}.en`);
  }
  if (patchObj.gu !== undefined) {
    targetObj.gu = patchObj.gu;
    updatedFields.push(`${prefix}.gu`);
  }
}

function normalizeInitiativesInput(items = []) {
  return items.map((item, index) => ({
    key: item.key,
    title: {
      en: item.title?.en ?? '',
      gu: item.title?.gu ?? '',
    },
    description: {
      en: item.description?.en ?? '',
      gu: item.description?.gu ?? '',
    },
    displayOrder: item.displayOrder ?? index,
  }));
}

function resolveUpdateAuditAction(previousStatus, nextStatus) {
  if (previousStatus === nextStatus) {
    return 'page.update';
  }
  if (previousStatus === 'archived') return 'page.restore';
  if (nextStatus === 'published') return 'page.publish';
  if (nextStatus === 'unpublished') return 'page.unpublish';
  if (nextStatus === 'archived') return 'page.archive';
  return 'page.update';
}

export async function getPublishedPageBySlug(slug) {
  const normalizedSlug = String(slug || '').trim().toLowerCase();
  const page = await Page.findOne({
    slug: normalizedSlug,
    status: 'published',
    isDeleted: false,
  });

  if (!page) {
    throw new ApiError(404, 'Published page not found.');
  }

  return serializePublicPage(page);
}

export async function listPages({
  page = 1,
  limit = 20,
  status,
  slug,
  search,
  isDeleted,
  sortBy = 'updatedAt',
  sortOrder = 'desc',
  actorPermissions = [],
}) {
  if (
    isDeleted === true &&
    !actorPermissions.includes(PERMISSIONS.PAGES_MANAGE)
  ) {
    throw new ApiError(
      403,
      'Insufficient permissions to view deleted pages.'
    );
  }

  const filter = {
    isDeleted: isDeleted === true,
  };

  if (status) {
    filter.status = status;
  }

  if (slug) {
    filter.slug = slug;
  }

  if (search && search.trim()) {
    const pattern = new RegExp(escapeRegExp(search.trim()), 'i');
    filter.$or = [
      { slug: pattern },
      { 'title.en': pattern },
      { 'title.gu': pattern },
      { 'introduction.en': pattern },
      { 'introduction.gu': pattern },
    ];
  }

  const sortFieldMap = {
    updatedAt: 'updatedAt',
    createdAt: 'createdAt',
    publishedAt: 'publishedAt',
    title: 'title.en',
    slug: 'slug',
  };
  const sortField = sortFieldMap[sortBy] || 'updatedAt';
  const sortDir = sortOrder === 'asc' ? 1 : -1;

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    Page.find(filter)
      .populate('createdBy', 'fullName email')
      .populate('updatedBy', 'fullName email')
      .populate('deletedBy', 'fullName email')
      .sort({ [sortField]: sortDir, _id: -1 })
      .skip(skip)
      .limit(limit),
    Page.countDocuments(filter),
  ]);

  return {
    pages: items.map(serializeAdminPage),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function getPageById(pageId) {
  if (!mongoose.Types.ObjectId.isValid(pageId)) {
    throw new ApiError(400, 'Invalid page identifier.');
  }

  const page = await Page.findOne({ _id: pageId, isDeleted: false })
    .populate('createdBy', 'fullName email')
    .populate('updatedBy', 'fullName email')
    .populate('deletedBy', 'fullName email');

  if (!page) {
    throw new ApiError(404, 'Page not found.');
  }

  return serializeAdminPage(page);
}

export async function createPage({ payload, actorAdmin, ipAddress = '' }) {
  const normalizedSlug = payload.slug.trim().toLowerCase();

  try {
    const createdPage = await runWithTransaction(async (session) => {
      const existing = await Page.findOne({
        slug: normalizedSlug,
        isDeleted: false,
      }).session(session);

      if (existing) {
        throw new ApiError(409, 'A page with this slug already exists.');
      }

      const [pageDoc] = await Page.create(
        [
          {
            slug: normalizedSlug,
            status: 'draft',
            title: {
              en: payload.title.en,
              gu: payload.title.gu ?? '',
            },
            subtitle: {
              en: payload.subtitle?.en ?? '',
              gu: payload.subtitle?.gu ?? '',
            },
            introduction: {
              en: payload.introduction?.en ?? '',
              gu: payload.introduction?.gu ?? '',
            },
            history: {
              en: payload.history?.en ?? '',
              gu: payload.history?.gu ?? '',
            },
            establishmentYear: {
              en: payload.establishmentYear?.en ?? null,
              gu: payload.establishmentYear?.gu ?? null,
            },
            vision: {
              en: payload.vision?.en ?? '',
              gu: payload.vision?.gu ?? '',
            },
            mission: {
              en: payload.mission?.en ?? '',
              gu: payload.mission?.gu ?? '',
            },
            values: {
              en: payload.values?.en ?? '',
              gu: payload.values?.gu ?? '',
            },
            initiatives: normalizeInitiativesInput(payload.initiatives),
            seo: {
              metaTitle: {
                en: payload.seo?.metaTitle?.en ?? '',
                gu: payload.seo?.metaTitle?.gu ?? '',
              },
              metaDescription: {
                en: payload.seo?.metaDescription?.en ?? '',
                gu: payload.seo?.metaDescription?.gu ?? '',
              },
              ogImage: {
                url: payload.seo?.ogImage?.url ?? null,
                publicId: payload.seo?.ogImage?.publicId ?? null,
                alt: {
                  en: payload.seo?.ogImage?.alt?.en ?? '',
                  gu: payload.seo?.ogImage?.alt?.gu ?? '',
                },
              },
            },
            isSystem: normalizedSlug === 'about',
            isDeleted: false,
            deletedAt: null,
            deletedBy: null,
            publishedAt: null,
            createdBy: actorAdmin._id,
            updatedBy: actorAdmin._id,
            version: 0,
          },
        ],
        { session }
      );

      await recordActivity(
        {
          actor: actorAdmin._id,
          actorEmail: actorAdmin.email,
          actorRole: actorAdmin.role?.name || '',
          action: 'page.create',
          resourceType: 'page',
          resourceId: pageDoc._id.toString(),
          summary: `Admin ${actorAdmin.email} created draft page "${normalizedSlug}"`,
          metadata: {
            slug: normalizedSlug,
            status: pageDoc.status,
            isSystem: pageDoc.isSystem,
          },
          ipAddress,
        },
        session
      );

      return Page.findById(pageDoc._id)
        .populate('createdBy', 'fullName email')
        .populate('updatedBy', 'fullName email')
        .session(session);
    });

    return serializeAdminPage(createdPage);
  } catch (error) {
    if (error?.code === 11000) {
      throw new ApiError(409, 'A page with this slug already exists.');
    }
    if (error?.name === 'ValidationError') {
      throw formatMongooseValidationError(error);
    }
    throw error;
  }
}

export async function updatePage({
  pageId,
  updates,
  actorAdmin,
  ipAddress = '',
}) {
  if (!mongoose.Types.ObjectId.isValid(pageId)) {
    throw new ApiError(400, 'Invalid page identifier.');
  }

  const { expectedVersion, ...fields } = updates;

  try {
    const updatedDoc = await runWithTransaction(async (session) => {
      const pageDoc = await Page.findOne({
        _id: pageId,
        isDeleted: false,
      }).session(session);

      if (!pageDoc) {
        throw new ApiError(404, 'Page not found.');
      }

      const currentVersion = pageDoc.version ?? 0;
      if (
        expectedVersion !== undefined &&
        currentVersion !== expectedVersion
      ) {
        throw new ApiError(
          409,
          'Page was modified by another administrator. Please reload and try again.'
        );
      }

      const previousStatus = pageDoc.status;
      const updatedFields = [];
      ensureNestedBilingualObjects(pageDoc);

      if (fields.slug !== undefined && fields.slug !== pageDoc.slug) {
        if (pageDoc.isSystem || pageDoc.slug === 'about') {
          throw new ApiError(
            409,
            'Core system page slug cannot be modified.'
          );
        }
        if (fields.slug === 'about') {
          throw new ApiError(409, 'Slug "about" is reserved.');
        }

        const slugConflict = await Page.findOne({
          _id: { $ne: pageDoc._id },
          slug: fields.slug,
          isDeleted: false,
        }).session(session);
        if (slugConflict) {
          throw new ApiError(409, 'A page with this slug already exists.');
        }

        pageDoc.slug = fields.slug;
        updatedFields.push('slug');
      }

      applyBilingualPatch(pageDoc.title, fields.title, 'title', updatedFields);
      applyBilingualPatch(
        pageDoc.subtitle,
        fields.subtitle,
        'subtitle',
        updatedFields
      );
      applyBilingualPatch(
        pageDoc.introduction,
        fields.introduction,
        'introduction',
        updatedFields
      );
      applyBilingualPatch(
        pageDoc.history,
        fields.history,
        'history',
        updatedFields
      );
      applyBilingualPatch(
        pageDoc.establishmentYear,
        fields.establishmentYear,
        'establishmentYear',
        updatedFields
      );
      applyBilingualPatch(pageDoc.vision, fields.vision, 'vision', updatedFields);
      applyBilingualPatch(
        pageDoc.mission,
        fields.mission,
        'mission',
        updatedFields
      );
      applyBilingualPatch(pageDoc.values, fields.values, 'values', updatedFields);

      if (fields.initiatives !== undefined) {
        pageDoc.initiatives = normalizeInitiativesInput(fields.initiatives);
        updatedFields.push('initiatives');
      }

      if (fields.seo) {
        if (fields.seo.metaTitle) {
          applyBilingualPatch(
            pageDoc.seo.metaTitle,
            fields.seo.metaTitle,
            'seo.metaTitle',
            updatedFields
          );
        }
        if (fields.seo.metaDescription) {
          applyBilingualPatch(
            pageDoc.seo.metaDescription,
            fields.seo.metaDescription,
            'seo.metaDescription',
            updatedFields
          );
        }
        if (fields.seo.ogImage) {
          if (fields.seo.ogImage.url !== undefined) {
            pageDoc.seo.ogImage.url = fields.seo.ogImage.url;
            updatedFields.push('seo.ogImage.url');
          }
          if (fields.seo.ogImage.publicId !== undefined) {
            pageDoc.seo.ogImage.publicId = fields.seo.ogImage.publicId;
            updatedFields.push('seo.ogImage.publicId');
          }
          if (fields.seo.ogImage.alt) {
            applyBilingualPatch(
              pageDoc.seo.ogImage.alt,
              fields.seo.ogImage.alt,
              'seo.ogImage.alt',
              updatedFields
            );
          }
        }
      }

      if (fields.status !== undefined) {
        const allowed = ALLOWED_STATUS_TRANSITIONS[previousStatus];
        if (!allowed || !allowed.has(fields.status)) {
          throw new ApiError(
            400,
            `Invalid page status transition from "${previousStatus}" to "${fields.status}".`
          );
        }

        if (fields.status !== previousStatus) {
          pageDoc.status = fields.status;
          updatedFields.push('status');

          if (fields.status === 'published') {
            pageDoc.publishedAt = new Date();
          }
        }
      }

      pageDoc.updatedBy = actorAdmin._id;
      pageDoc.version = currentVersion + 1;

      await pageDoc.save({ session });
      await pageDoc.populate('createdBy', 'fullName email');
      await pageDoc.populate('updatedBy', 'fullName email');
      await pageDoc.populate('deletedBy', 'fullName email');

      const auditAction = resolveUpdateAuditAction(previousStatus, pageDoc.status);

      await recordActivity(
        {
          actor: actorAdmin._id,
          actorEmail: actorAdmin.email,
          actorRole: actorAdmin.role?.name || '',
          action: auditAction,
          resourceType: 'page',
          resourceId: pageDoc._id.toString(),
          summary: `Admin ${actorAdmin.email} updated page "${pageDoc.slug}" (${auditAction})`,
          metadata: {
            slug: pageDoc.slug,
            previousStatus,
            newStatus: pageDoc.status,
            previousVersion: currentVersion,
            newVersion: pageDoc.version,
            updatedFields,
          },
          ipAddress,
        },
        session
      );

      return pageDoc;
    });

    return serializeAdminPage(updatedDoc);
  } catch (error) {
    if (error?.code === 11000) {
      throw new ApiError(409, 'A page with this slug already exists.');
    }
    if (error?.name === 'ValidationError') {
      throw formatMongooseValidationError(error);
    }
    throw error;
  }
}

export async function softDeletePage({
  pageId,
  actorAdmin,
  ipAddress = '',
}) {
  if (!mongoose.Types.ObjectId.isValid(pageId)) {
    throw new ApiError(400, 'Invalid page identifier.');
  }

  const deletedDoc = await runWithTransaction(async (session) => {
    const pageDoc = await Page.findOne({
      _id: pageId,
      isDeleted: false,
    }).session(session);

    if (!pageDoc) {
      throw new ApiError(404, 'Page not found.');
    }

    if (pageDoc.isSystem || pageDoc.slug === 'about') {
      throw new ApiError(
        409,
        'Core system pages cannot be deleted.'
      );
    }

    const previousStatus = pageDoc.status;
    const previousVersion = pageDoc.version ?? 0;

    pageDoc.isDeleted = true;
    pageDoc.deletedAt = new Date();
    pageDoc.deletedBy = actorAdmin._id;
    pageDoc.status = 'archived';
    pageDoc.updatedBy = actorAdmin._id;
    pageDoc.version = previousVersion + 1;

    await pageDoc.save({ session });
    await pageDoc.populate('createdBy', 'fullName email');
    await pageDoc.populate('updatedBy', 'fullName email');
    await pageDoc.populate('deletedBy', 'fullName email');

    await recordActivity(
      {
        actor: actorAdmin._id,
        actorEmail: actorAdmin.email,
        actorRole: actorAdmin.role?.name || '',
        action: 'page.delete',
        resourceType: 'page',
        resourceId: pageDoc._id.toString(),
        summary: `Admin ${actorAdmin.email} soft-deleted page "${pageDoc.slug}"`,
        metadata: {
          slug: pageDoc.slug,
          previousStatus,
          newStatus: pageDoc.status,
          previousVersion,
          newVersion: pageDoc.version,
        },
        ipAddress,
      },
      session
    );

    return pageDoc;
  });

  return serializeAdminPage(deletedDoc);
}
