import mongoose from 'mongoose';
import { detectImageMimeFromBuffer } from '../middleware/uploadMiddleware.js';
import { MediaAsset } from '../models/MediaAsset.js';
import { Setting } from '../models/Setting.js';
import { ApiError } from '../utils/ApiError.js';
import {
  destroyImageAsset,
  uploadImageBuffer,
} from '../utils/cloudinaryClient.js';
import { runWithTransaction } from '../utils/dbTransaction.js';
import { escapeRegExp } from '../utils/regex.js';
import { recordActivity } from './activityLogService.js';

const CLOUDINARY_FOLDER_ROOT = 'shree-umreth-mandal';

function resolveCategoryFolder(category = 'general') {
  return `${CLOUDINARY_FOLDER_ROOT}/${category}`;
}

export function serializeMediaAsset(asset) {
  return {
    id: asset._id.toString(),
    url: asset.url,
    publicId: asset.publicId,
    folder: asset.folder,
    category: asset.category,
    alt: {
      en: asset.alt?.en ?? '',
      gu: asset.alt?.gu ?? '',
    },
    caption: {
      en: asset.caption?.en ?? '',
      gu: asset.caption?.gu ?? '',
    },
    originalFilename: asset.originalFilename || '',
    mimeType: asset.mimeType || '',
    format: asset.format || '',
    bytes: asset.bytes ?? 0,
    width: asset.width ?? null,
    height: asset.height ?? null,
    isArchived: Boolean(asset.isArchived),
    uploadedBy: asset.uploadedBy ? asset.uploadedBy.toString() : null,
    createdAt: asset.createdAt,
    updatedAt: asset.updatedAt,
  };
}

function validateFileBufferOrThrow(file) {
  if (!file || !Buffer.isBuffer(file.buffer)) {
    throw new ApiError(400, 'An image file upload is required.');
  }
  const detectedMime = detectImageMimeFromBuffer(file.buffer);
  if (!detectedMime) {
    throw new ApiError(
      400,
      `Invalid or corrupted image binary signature for "${file.originalname || 'file'}". Only genuine JPEG, PNG, and WebP files are accepted.`
    );
  }
  return detectedMime;
}

export async function findMediaAssetUsages(asset) {
  const usages = [];
  const publicId = asset.publicId;
  if (!publicId) return usages;

  const settings = await Setting.findOne({ key: 'site_settings' });
  if (settings) {
    const slotChecks = [
      ['settings.officialLogo', settings.officialLogo?.publicId],
      ['settings.heroBanner', settings.heroBanner?.publicId],
      ['settings.aboutImage', settings.aboutImage?.publicId],
      ['settings.bannerImages.heritage', settings.bannerImages?.heritage?.publicId],
      ['settings.bannerImages.diyas', settings.bannerImages?.diyas?.publicId],
      ['settings.seo.ogImage', settings.seo?.ogImage?.publicId],
    ];
    for (const [label, slotPublicId] of slotChecks) {
      if (slotPublicId === publicId) {
        usages.push(label);
      }
    }
  }

  // Dynamically inspect CMS models introduced across modules without circular imports.
  const modelChecks = [
    ['Page', { 'seo.ogImage.publicId': publicId }, 'pages.seo'],
    ['Person', { 'photo.publicId': publicId }, 'presidents_committee.person'],
    ['CommitteeTerm', { 'groupPhoto.publicId': publicId }, 'committee.termGroupPhoto'],
    ['Event', { 'coverImage.publicId': publicId }, 'events.coverImage'],
    ['GalleryAlbum', { 'coverImage.publicId': publicId }, 'gallery.albumCover'],
    ['GalleryImage', { publicId }, 'gallery.image'],
    ['Announcement', { 'featuredImage.publicId': publicId }, 'announcements.image'],
  ];

  for (const [modelName, query, label] of modelChecks) {
    const Model = mongoose.models[modelName];
    if (Model) {
      const count = await Model.countDocuments(query);
      if (count > 0) {
        usages.push(`${label} (${count})`);
      }
    }
  }

  return usages;
}

export async function listMediaAssets({
  page = 1,
  limit = 24,
  category,
  search,
  isArchived = false,
}) {
  const filter = { isArchived: Boolean(isArchived) };
  if (category) {
    filter.category = category;
  }
  if (search && search.trim()) {
    const pattern = new RegExp(escapeRegExp(search.trim()), 'i');
    filter.$or = [
      { originalFilename: pattern },
      { 'alt.en': pattern },
      { 'alt.gu': pattern },
      { 'caption.en': pattern },
      { 'caption.gu': pattern },
      { publicId: pattern },
    ];
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    MediaAsset.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    MediaAsset.countDocuments(filter),
  ]);

  return {
    assets: items.map(serializeMediaAsset),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function uploadSingleMediaAsset({
  file,
  category = 'general',
  altEn = '',
  altGu = '',
  captionEn = '',
  captionGu = '',
  actor,
  ipAddress = '',
}) {
  const detectedMime = validateFileBufferOrThrow(file);
  const folder = resolveCategoryFolder(category);

  const uploaded = await uploadImageBuffer(file.buffer, { folder });

  try {
    const created = await runWithTransaction(async (session) => {
      const [asset] = await MediaAsset.create(
        [
          {
            url: uploaded.url,
            publicId: uploaded.publicId,
            folder,
            category,
            alt: { en: altEn, gu: altGu },
            caption: { en: captionEn, gu: captionGu },
            originalFilename: (file.originalname || '').slice(0, 255),
            mimeType: detectedMime,
            format: uploaded.format || '',
            bytes: uploaded.bytes ?? file.buffer.length,
            width: uploaded.width ?? null,
            height: uploaded.height ?? null,
            uploadedBy: actor._id,
          },
        ],
        { session }
      );

      await recordActivity(
        {
          actor: actor._id,
          actorEmail: actor.email,
          actorRole: actor.role?.name || '',
          action: 'media.upload',
          resourceType: 'media',
          resourceId: asset._id.toString(),
          summary: `Uploaded image "${asset.originalFilename || asset.publicId}" to ${category}`,
          metadata: {
            category,
            publicId: asset.publicId,
            bytes: asset.bytes,
          },
          ipAddress,
        },
        session
      );

      return asset;
    });

    return serializeMediaAsset(created);
  } catch (dbError) {
    // Compensating cleanup prevents orphaned Cloudinary files when DB commit fails.
    await destroyImageAsset(uploaded.publicId).catch(() => {});
    throw dbError;
  }
}

export async function uploadBulkMediaAssets({
  files = [],
  category = 'general',
  actor,
  ipAddress = '',
}) {
  if (!Array.isArray(files) || files.length === 0) {
    throw new ApiError(400, 'At least one image file is required for bulk upload.');
  }

  // Validate every binary signature upfront before uploading anything.
  const validatedFiles = files.map((file) => ({
    file,
    detectedMime: validateFileBufferOrThrow(file),
  }));

  const folder = resolveCategoryFolder(category);
  const uploadedItems = [];

  try {
    for (const entry of validatedFiles) {
      const uploaded = await uploadImageBuffer(entry.file.buffer, { folder });
      uploadedItems.push({ ...entry, uploaded });
    }

    const createdDocs = await runWithTransaction(async (session) => {
      const docsToInsert = uploadedItems.map(({ file, detectedMime, uploaded }) => ({
        url: uploaded.url,
        publicId: uploaded.publicId,
        folder,
        category,
        alt: { en: '', gu: '' },
        caption: { en: '', gu: '' },
        originalFilename: (file.originalname || '').slice(0, 255),
        mimeType: detectedMime,
        format: uploaded.format || '',
        bytes: uploaded.bytes ?? file.buffer.length,
        width: uploaded.width ?? null,
        height: uploaded.height ?? null,
        uploadedBy: actor._id,
      }));

      const created = await MediaAsset.insertMany(docsToInsert, { session });

      await recordActivity(
        {
          actor: actor._id,
          actorEmail: actor.email,
          actorRole: actor.role?.name || '',
          action: 'media.bulk_upload',
          resourceType: 'media',
          resourceId: category,
          summary: `Uploaded ${created.length} images to ${category}`,
          metadata: {
            category,
            count: created.length,
          },
          ipAddress,
        },
        session
      );

      return created;
    });

    return createdDocs.map(serializeMediaAsset);
  } catch (error) {
    await Promise.allSettled(
      uploadedItems.map((item) => destroyImageAsset(item.uploaded.publicId))
    );
    throw error;
  }
}

export async function updateMediaAssetMetadata({
  id,
  updates,
  actor,
  ipAddress = '',
}) {
  const updated = await runWithTransaction(async (session) => {
    const asset = await MediaAsset.findById(id).session(session);
    if (!asset) {
      throw new ApiError(404, 'Media asset not found.');
    }

    if (updates.category !== undefined) {
      asset.category = updates.category;
    }
    if (updates.alt !== undefined) {
      asset.alt = {
        en: updates.alt.en !== undefined ? updates.alt.en : asset.alt?.en || '',
        gu: updates.alt.gu !== undefined ? updates.alt.gu : asset.alt?.gu || '',
      };
    }
    if (updates.caption !== undefined) {
      asset.caption = {
        en:
          updates.caption.en !== undefined
            ? updates.caption.en
            : asset.caption?.en || '',
        gu:
          updates.caption.gu !== undefined
            ? updates.caption.gu
            : asset.caption?.gu || '',
      };
    }
    if (updates.isArchived !== undefined) {
      asset.isArchived = updates.isArchived;
    }

    await asset.save({ session });

    await recordActivity(
      {
        actor: actor._id,
        actorEmail: actor.email,
        actorRole: actor.role?.name || '',
        action: 'media.update',
        resourceType: 'media',
        resourceId: asset._id.toString(),
        summary: `Updated media metadata for "${asset.originalFilename || asset.publicId}"`,
        metadata: {
          updatedFields: Object.keys(updates),
        },
        ipAddress,
      },
      session
    );

    return asset;
  });

  return serializeMediaAsset(updated);
}

export async function replaceMediaAssetFile({
  id,
  file,
  actor,
  ipAddress = '',
}) {
  const detectedMime = validateFileBufferOrThrow(file);

  const existing = await MediaAsset.findById(id);
  if (!existing) {
    throw new ApiError(404, 'Media asset not found.');
  }

  const folder = resolveCategoryFolder(existing.category);
  const uploaded = await uploadImageBuffer(file.buffer, { folder });
  const oldPublicId = existing.publicId;

  let updated;
  try {
    updated = await runWithTransaction(async (session) => {
      const asset = await MediaAsset.findById(id).session(session);
      if (!asset) {
        throw new ApiError(404, 'Media asset not found.');
      }

      asset.url = uploaded.url;
      asset.publicId = uploaded.publicId;
      asset.folder = folder;
      asset.originalFilename = (file.originalname || '').slice(0, 255);
      asset.mimeType = detectedMime;
      asset.format = uploaded.format || '';
      asset.bytes = uploaded.bytes ?? file.buffer.length;
      asset.width = uploaded.width ?? null;
      asset.height = uploaded.height ?? null;

      await asset.save({ session });

      await recordActivity(
        {
          actor: actor._id,
          actorEmail: actor.email,
          actorRole: actor.role?.name || '',
          action: 'media.replace',
          resourceType: 'media',
          resourceId: asset._id.toString(),
          summary: `Replaced image file for media asset ${asset._id.toString()}`,
          metadata: {
            previousPublicId: oldPublicId,
            newPublicId: uploaded.publicId,
          },
          ipAddress,
        },
        session
      );

      return asset;
    });
  } catch (dbError) {
    await destroyImageAsset(uploaded.publicId).catch(() => {});
    throw dbError;
  }

  if (oldPublicId && oldPublicId !== uploaded.publicId) {
    await destroyImageAsset(oldPublicId).catch(() => {});
  }

  return serializeMediaAsset(updated);
}

export async function deleteMediaAsset({ id, actor, ipAddress = '' }) {
  const asset = await MediaAsset.findById(id);
  if (!asset) {
    throw new ApiError(404, 'Media asset not found.');
  }

  const usages = await findMediaAssetUsages(asset);
  if (usages.length > 0) {
    throw new ApiError(
      409,
      `Cannot delete media asset because it is currently referenced by: ${usages.join(', ')}.`,
      [{ field: 'id', message: `Referenced in: ${usages.join(', ')}` }]
    );
  }

  await destroyImageAsset(asset.publicId);

  await runWithTransaction(async (session) => {
    await MediaAsset.deleteOne({ _id: asset._id }, { session });

    await recordActivity(
      {
        actor: actor._id,
        actorEmail: actor.email,
        actorRole: actor.role?.name || '',
        action: 'media.delete',
        resourceType: 'media',
        resourceId: asset._id.toString(),
        summary: `Deleted media asset "${asset.originalFilename || asset.publicId}"`,
        metadata: {
          publicId: asset.publicId,
          category: asset.category,
        },
        ipAddress,
      },
      session
    );
  });

  return { deletedId: asset._id.toString() };
}
