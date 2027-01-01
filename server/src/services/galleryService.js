import mongoose from 'mongoose';
import { GalleryAlbum } from '../models/GalleryAlbum.js';
import { GalleryImage } from '../models/GalleryImage.js';
import { ApiError } from '../utils/ApiError.js';
import { runWithTransaction } from '../utils/dbTransaction.js';
import { recordActivity } from './activityLogService.js';

function hasNonEmpty(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

export function serializeGalleryAlbum(album, { includePrivate = false } = {}) {
  return {
    _id: album._id.toString(),
    id: album._id.toString(),
    title: {
      en: album.title?.en ?? '',
      gu: album.title?.gu ?? '',
    },
    description: {
      en: album.description?.en ?? '',
      gu: album.description?.gu ?? '',
    },
    eventId: album.event ? album.event.toString() : null,
    coverImage: {
      url: album.coverImage?.url ?? null,
      alt: {
        en: album.coverImage?.alt?.en ?? '',
        gu: album.coverImage?.alt?.gu ?? '',
      },
      ...(includePrivate
        ? { publicId: album.coverImage?.publicId ?? null }
        : {}),
    },
    displayOrder: album.displayOrder ?? 0,
    status: album.status,
    publishedAt: album.publishedAt || null,
    ...(includePrivate
      ? {
          version: album.version ?? 0,
          createdAt: album.createdAt || null,
          updatedAt: album.updatedAt || null,
        }
      : {}),
  };
}

export function serializeGalleryImage(img, { includePrivate = false } = {}) {
  return {
    _id: img._id.toString(),
    id: img._id.toString(),
    albumId: img.album?.toString(),
    url: img.url,
    caption: {
      en: img.caption?.en ?? '',
      gu: img.caption?.gu ?? '',
    },
    displayOrder: img.displayOrder ?? 0,
    ...(includePrivate
      ? {
          publicId: img.publicId,
          mediaAssetId: img.mediaAsset ? img.mediaAsset.toString() : null,
          createdAt: img.createdAt || null,
        }
      : {}),
  };
}

export async function getPublicGallery() {
  const albums = await GalleryAlbum.find({ status: 'published' }).sort({
    displayOrder: 1,
    createdAt: -1,
  });

  if (albums.length === 0) {
    return { albums: [], images: [] };
  }

  const albumIds = albums.map((a) => a._id);
  const images = await GalleryImage.find({ album: { $in: albumIds } }).sort({
    displayOrder: 1,
    createdAt: 1,
  });

  return {
    albums: albums.map((a) => serializeGalleryAlbum(a, { includePrivate: false })),
    images: images.map((i) => serializeGalleryImage(i, { includePrivate: false })),
  };
}

export async function listAdminGalleryAlbums() {
  const albums = await GalleryAlbum.find({}).sort({
    displayOrder: 1,
    createdAt: -1,
  });
  return albums.map((a) => serializeGalleryAlbum(a, { includePrivate: true }));
}

export async function createGalleryAlbum({ payload, actorAdmin, ipAddress = '' }) {
  if (
    payload.status === 'published' &&
    (!hasNonEmpty(payload.title?.en) || !hasNonEmpty(payload.title?.gu))
  ) {
    throw new ApiError(
      400,
      'Gallery album requires both English and Gujarati titles before publishing.'
    );
  }

  const created = await runWithTransaction(async (session) => {
    const [doc] = await GalleryAlbum.create(
      [
        {
          title: payload.title,
          description: payload.description || { en: '', gu: '' },
          event: payload.eventId || null,
          coverImage: {
            url: payload.coverImage?.url ?? null,
            publicId: payload.coverImage?.publicId ?? null,
            alt: {
              en: payload.coverImage?.alt?.en ?? '',
              gu: payload.coverImage?.alt?.gu ?? '',
            },
          },
          displayOrder: payload.displayOrder ?? 0,
          status: payload.status || 'draft',
          publishedAt: payload.status === 'published' ? new Date() : null,
          createdBy: actorAdmin._id,
          updatedBy: actorAdmin._id,
        },
      ],
      { session }
    );

    await recordActivity(
      {
        actor: actorAdmin._id,
        actorEmail: actorAdmin.email,
        actorRole: actorAdmin.role?.name || '',
        action: 'gallery.album_create',
        resourceType: 'gallery_album',
        resourceId: doc._id.toString(),
        summary: `Created gallery album "${doc.title.en}"`,
        ipAddress,
      },
      session
    );

    return doc;
  });

  return serializeGalleryAlbum(created, { includePrivate: true });
}

export async function updateGalleryAlbum({
  id,
  updates,
  actorAdmin,
  ipAddress = '',
}) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, 'Invalid album identifier.');
  }

  const updated = await runWithTransaction(async (session) => {
    const doc = await GalleryAlbum.findById(id).session(session);
    if (!doc) throw new ApiError(404, 'Gallery album not found.');

    const currentVersion = doc.version ?? 0;
    if (
      updates.expectedVersion !== undefined &&
      updates.expectedVersion !== currentVersion
    ) {
      throw new ApiError(
        409,
        'Gallery album was modified concurrently. Please reload.'
      );
    }

    if (updates.title) {
      if (updates.title.en !== undefined) doc.title.en = updates.title.en;
      if (updates.title.gu !== undefined) doc.title.gu = updates.title.gu;
    }
    if (updates.description) {
      if (updates.description.en !== undefined) {
        doc.description.en = updates.description.en;
      }
      if (updates.description.gu !== undefined) {
        doc.description.gu = updates.description.gu;
      }
    }
    if (updates.eventId !== undefined) {
      doc.event = updates.eventId || null;
    }
    if (updates.coverImage) {
      doc.coverImage ??= { url: null, publicId: null, alt: {} };
      if (updates.coverImage.url !== undefined) {
        doc.coverImage.url = updates.coverImage.url;
      }
      if (updates.coverImage.publicId !== undefined) {
        doc.coverImage.publicId = updates.coverImage.publicId;
      }
      if (updates.coverImage.alt) {
        doc.coverImage.alt ??= {};
        if (updates.coverImage.alt.en !== undefined) {
          doc.coverImage.alt.en = updates.coverImage.alt.en;
        }
        if (updates.coverImage.alt.gu !== undefined) {
          doc.coverImage.alt.gu = updates.coverImage.alt.gu;
        }
      }
    }
    if (updates.displayOrder !== undefined) {
      doc.displayOrder = updates.displayOrder;
    }
    if (updates.status !== undefined) {
      if (
        updates.status === 'published' &&
        (!hasNonEmpty(doc.title?.en) || !hasNonEmpty(doc.title?.gu))
      ) {
        throw new ApiError(
          400,
          'Gallery album requires both English and Gujarati titles before publishing.'
        );
      }
      if (updates.status === 'published' && doc.status !== 'published') {
        doc.publishedAt = new Date();
      }
      doc.status = updates.status;
    }

    doc.updatedBy = actorAdmin._id;
    doc.version = currentVersion + 1;
    await doc.save({ session });

    await recordActivity(
      {
        actor: actorAdmin._id,
        actorEmail: actorAdmin.email,
        actorRole: actorAdmin.role?.name || '',
        action: 'gallery.album_update',
        resourceType: 'gallery_album',
        resourceId: doc._id.toString(),
        summary: `Updated gallery album "${doc.title.en}" (${doc.status})`,
        ipAddress,
      },
      session
    );

    return doc;
  });

  return serializeGalleryAlbum(updated, { includePrivate: true });
}

export async function deleteGalleryAlbum({ id, actorAdmin, ipAddress = '' }) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, 'Invalid album identifier.');
  }

  return runWithTransaction(async (session) => {
    const doc = await GalleryAlbum.findById(id).session(session);
    if (!doc) throw new ApiError(404, 'Gallery album not found.');

    await GalleryImage.deleteMany({ album: doc._id }, { session });
    await GalleryAlbum.deleteOne({ _id: doc._id }, { session });

    await recordActivity(
      {
        actor: actorAdmin._id,
        actorEmail: actorAdmin.email,
        actorRole: actorAdmin.role?.name || '',
        action: 'gallery.album_delete',
        resourceType: 'gallery_album',
        resourceId: doc._id.toString(),
        summary: `Deleted gallery album "${doc.title.en}"`,
        ipAddress,
      },
      session
    );

    return { deletedId: doc._id.toString() };
  });
}

export async function listAdminAlbumImages(albumId) {
  if (!mongoose.Types.ObjectId.isValid(albumId)) {
    throw new ApiError(400, 'Invalid album identifier.');
  }
  const images = await GalleryImage.find({ album: albumId }).sort({
    displayOrder: 1,
    createdAt: 1,
  });
  return images.map((i) => serializeGalleryImage(i, { includePrivate: true }));
}

export async function addImagesToAlbum({
  albumId,
  images,
  actorAdmin,
  ipAddress = '',
}) {
  if (!mongoose.Types.ObjectId.isValid(albumId)) {
    throw new ApiError(400, 'Invalid album identifier.');
  }

  const created = await runWithTransaction(async (session) => {
    const album = await GalleryAlbum.findById(albumId).session(session);
    if (!album) throw new ApiError(404, 'Gallery album not found.');

    const docsToInsert = images.map((img, idx) => ({
      album: album._id,
      url: img.url,
      publicId: img.publicId,
      mediaAsset: img.mediaAssetId || null,
      caption: img.caption || { en: '', gu: '' },
      displayOrder: img.displayOrder ?? idx,
      uploadedBy: actorAdmin._id,
    }));

    const inserted = await GalleryImage.insertMany(docsToInsert, { session });

    await recordActivity(
      {
        actor: actorAdmin._id,
        actorEmail: actorAdmin.email,
        actorRole: actorAdmin.role?.name || '',
        action: 'gallery.images_add',
        resourceType: 'gallery_album',
        resourceId: album._id.toString(),
        summary: `Added ${inserted.length} photos to album "${album.title.en}"`,
        ipAddress,
      },
      session
    );

    return inserted;
  });

  return created.map((i) => serializeGalleryImage(i, { includePrivate: true }));
}

export async function updateGalleryImage({
  id,
  updates,
  actorAdmin,
  ipAddress = '',
}) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, 'Invalid gallery image identifier.');
  }

  const updated = await runWithTransaction(async (session) => {
    const doc = await GalleryImage.findById(id).session(session);
    if (!doc) throw new ApiError(404, 'Gallery image not found.');

    if (updates.caption) {
      if (updates.caption.en !== undefined) doc.caption.en = updates.caption.en;
      if (updates.caption.gu !== undefined) doc.caption.gu = updates.caption.gu;
    }
    if (updates.displayOrder !== undefined) {
      doc.displayOrder = updates.displayOrder;
    }
    await doc.save({ session });

    await recordActivity(
      {
        actor: actorAdmin._id,
        actorEmail: actorAdmin.email,
        actorRole: actorAdmin.role?.name || '',
        action: 'gallery.image_update',
        resourceType: 'gallery_image',
        resourceId: doc._id.toString(),
        summary: `Updated gallery photo caption/order`,
        ipAddress,
      },
      session
    );

    return doc;
  });

  return serializeGalleryImage(updated, { includePrivate: true });
}

export async function deleteGalleryImage({ id, actorAdmin, ipAddress = '' }) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, 'Invalid gallery image identifier.');
  }

  return runWithTransaction(async (session) => {
    const doc = await GalleryImage.findById(id).session(session);
    if (!doc) throw new ApiError(404, 'Gallery image not found.');

    await GalleryImage.deleteOne({ _id: doc._id }, { session });

    await recordActivity(
      {
        actor: actorAdmin._id,
        actorEmail: actorAdmin.email,
        actorRole: actorAdmin.role?.name || '',
        action: 'gallery.image_delete',
        resourceType: 'gallery_image',
        resourceId: doc._id.toString(),
        summary: `Removed photo from gallery album`,
        ipAddress,
      },
      session
    );

    return { deletedId: doc._id.toString() };
  });
}
