import mongoose from 'mongoose';
import { Announcement } from '../models/Announcement.js';
import { Event } from '../models/Event.js';
import { ApiError } from '../utils/ApiError.js';
import { runWithTransaction } from '../utils/dbTransaction.js';
import { recordActivity } from './activityLogService.js';

function hasNonEmpty(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

export function serializeEvent(event, { includePrivate = false } = {}) {
  return {
    _id: event._id.toString(),
    id: event._id.toString(),
    slug: event.slug,
    title: {
      en: event.title?.en ?? '',
      gu: event.title?.gu ?? '',
    },
    summary: {
      en: event.summary?.en ?? '',
      gu: event.summary?.gu ?? '',
    },
    description: {
      en: event.description?.en ?? '',
      gu: event.description?.gu ?? '',
    },
    eventDate: event.eventDate,
    timeText: {
      en: event.timeText?.en ?? '',
      gu: event.timeText?.gu ?? '',
    },
    venue: {
      en: event.venue?.en ?? '',
      gu: event.venue?.gu ?? '',
    },
    coverImage: {
      url: event.coverImage?.url ?? null,
      alt: {
        en: event.coverImage?.alt?.en ?? '',
        gu: event.coverImage?.alt?.gu ?? '',
      },
      ...(includePrivate
        ? { publicId: event.coverImage?.publicId ?? null }
        : {}),
    },
    albumId: event.album ? event.album.toString() : null,
    status: event.status,
    publishedAt: event.publishedAt || null,
    ...(includePrivate
      ? {
          version: event.version ?? 0,
          createdAt: event.createdAt || null,
          updatedAt: event.updatedAt || null,
        }
      : {}),
  };
}

export function serializeAnnouncement(item, { includePrivate = false } = {}) {
  return {
    _id: item._id.toString(),
    id: item._id.toString(),
    slug: item.slug,
    title: {
      en: item.title?.en ?? '',
      gu: item.title?.gu ?? '',
    },
    summary: {
      en: item.summary?.en ?? '',
      gu: item.summary?.gu ?? '',
    },
    description: {
      en: item.description?.en ?? '',
      gu: item.description?.gu ?? '',
    },
    featuredImage: {
      url: item.featuredImage?.url ?? null,
      alt: {
        en: item.featuredImage?.alt?.en ?? '',
        gu: item.featuredImage?.alt?.gu ?? '',
      },
      ...(includePrivate
        ? { publicId: item.featuredImage?.publicId ?? null }
        : {}),
    },
    priority: item.priority ?? 0,
    status: item.status,
    publishedAt: item.publishedAt || null,
    ...(includePrivate
      ? {
          version: item.version ?? 0,
          createdAt: item.createdAt || null,
          updatedAt: item.updatedAt || null,
        }
      : {}),
  };
}

function assertBilingualPublishable(doc, label) {
  if (!hasNonEmpty(doc.title?.en) || !hasNonEmpty(doc.title?.gu)) {
    throw new ApiError(
      400,
      `${label} requires both English and Gujarati titles before publishing.`
    );
  }
  const hasEnBody =
    hasNonEmpty(doc.description?.en) || hasNonEmpty(doc.summary?.en);
  const hasGuBody =
    hasNonEmpty(doc.description?.gu) || hasNonEmpty(doc.summary?.gu);
  if (!hasEnBody || !hasGuBody) {
    throw new ApiError(
      400,
      `${label} requires English and Gujarati summary or description before publishing.`
    );
  }
}

// ==========================================
// EVENTS CRUD & PUBLIC
// ==========================================

export async function getPublicEvents() {
  const events = await Event.find({ status: 'published' }).sort({
    eventDate: -1,
  });
  return events.map((e) => serializeEvent(e, { includePrivate: false }));
}

export async function getPublicEventBySlug(slug) {
  const event = await Event.findOne({
    slug: String(slug || '').trim().toLowerCase(),
    status: 'published',
  });
  if (!event) {
    throw new ApiError(404, 'Event not found.');
  }
  return serializeEvent(event, { includePrivate: false });
}

export async function listAdminEvents() {
  const events = await Event.find({}).sort({ eventDate: -1, createdAt: -1 });
  return events.map((e) => serializeEvent(e, { includePrivate: true }));
}

export async function createEvent({ payload, actorAdmin, ipAddress = '' }) {
  try {
    const created = await runWithTransaction(async (session) => {
      const normalizedSlug = payload.slug.trim().toLowerCase();
      const existing = await Event.findOne({ slug: normalizedSlug }).session(
        session
      );
      if (existing) {
        throw new ApiError(409, 'An event with this slug already exists.');
      }

      if (payload.status === 'published') {
        assertBilingualPublishable(payload, 'Event');
      }

      const [doc] = await Event.create(
        [
          {
            slug: normalizedSlug,
            title: payload.title,
            summary: payload.summary || { en: '', gu: '' },
            description: payload.description || { en: '', gu: '' },
            eventDate: payload.eventDate,
            timeText: payload.timeText || { en: '', gu: '' },
            venue: payload.venue || { en: '', gu: '' },
            coverImage: {
              url: payload.coverImage?.url ?? null,
              publicId: payload.coverImage?.publicId ?? null,
              alt: {
                en: payload.coverImage?.alt?.en ?? '',
                gu: payload.coverImage?.alt?.gu ?? '',
              },
            },
            album: payload.albumId || null,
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
          action: 'event.create',
          resourceType: 'event',
          resourceId: doc._id.toString(),
          summary: `Created event "${doc.title.en}" (${doc.status})`,
          ipAddress,
        },
        session
      );

      return doc;
    });

    return serializeEvent(created, { includePrivate: true });
  } catch (error) {
    if (error?.code === 11000) {
      throw new ApiError(409, 'An event with this slug already exists.');
    }
    throw error;
  }
}

export async function updateEvent({
  id,
  updates,
  actorAdmin,
  ipAddress = '',
}) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, 'Invalid event identifier.');
  }

  try {
    const updated = await runWithTransaction(async (session) => {
      const doc = await Event.findById(id).session(session);
      if (!doc) throw new ApiError(404, 'Event not found.');

      const currentVersion = doc.version ?? 0;
      if (
        updates.expectedVersion !== undefined &&
        updates.expectedVersion !== currentVersion
      ) {
        throw new ApiError(
          409,
          'Event was modified concurrently. Please reload.'
        );
      }

      if (updates.slug !== undefined && updates.slug !== doc.slug) {
        const collision = await Event.findOne({
          _id: { $ne: doc._id },
          slug: updates.slug,
        }).session(session);
        if (collision) {
          throw new ApiError(409, 'An event with this slug already exists.');
        }
        doc.slug = updates.slug;
      }

      const patchBilingual = (target, src) => {
        if (!src) return;
        if (src.en !== undefined) target.en = src.en;
        if (src.gu !== undefined) target.gu = src.gu;
      };

      patchBilingual(doc.title, updates.title);
      patchBilingual(doc.summary, updates.summary);
      patchBilingual(doc.description, updates.description);
      patchBilingual(doc.timeText, updates.timeText);
      patchBilingual(doc.venue, updates.venue);

      if (updates.eventDate !== undefined) doc.eventDate = updates.eventDate;
      if (updates.albumId !== undefined) doc.album = updates.albumId || null;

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
          patchBilingual(doc.coverImage.alt, updates.coverImage.alt);
        }
      }

      if (updates.status !== undefined) {
        if (updates.status === 'published') {
          assertBilingualPublishable(doc, 'Event');
          if (doc.status !== 'published') doc.publishedAt = new Date();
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
          action: 'event.update',
          resourceType: 'event',
          resourceId: doc._id.toString(),
          summary: `Updated event "${doc.title.en}" (${doc.status})`,
          ipAddress,
        },
        session
      );

      return doc;
    });

    return serializeEvent(updated, { includePrivate: true });
  } catch (error) {
    if (error?.code === 11000) {
      throw new ApiError(409, 'An event with this slug already exists.');
    }
    throw error;
  }
}

export async function deleteEvent({ id, actorAdmin, ipAddress = '' }) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, 'Invalid event identifier.');
  }

  return runWithTransaction(async (session) => {
    const doc = await Event.findById(id).session(session);
    if (!doc) throw new ApiError(404, 'Event not found.');

    await Event.deleteOne({ _id: doc._id }, { session });

    await recordActivity(
      {
        actor: actorAdmin._id,
        actorEmail: actorAdmin.email,
        actorRole: actorAdmin.role?.name || '',
        action: 'event.delete',
        resourceType: 'event',
        resourceId: doc._id.toString(),
        summary: `Deleted event "${doc.title.en}"`,
        ipAddress,
      },
      session
    );

    return { deletedId: doc._id.toString() };
  });
}

// ==========================================
// ANNOUNCEMENTS CRUD & PUBLIC
// ==========================================

export async function getPublicAnnouncements() {
  const items = await Announcement.find({ status: 'published' }).sort({
    priority: -1,
    publishedAt: -1,
    createdAt: -1,
  });
  return items.map((a) => serializeAnnouncement(a, { includePrivate: false }));
}

export async function getPublicAnnouncementBySlug(slug) {
  const item = await Announcement.findOne({
    slug: String(slug || '').trim().toLowerCase(),
    status: 'published',
  });
  if (!item) {
    throw new ApiError(404, 'Announcement not found.');
  }
  return serializeAnnouncement(item, { includePrivate: false });
}

export async function listAdminAnnouncements() {
  const items = await Announcement.find({}).sort({
    priority: -1,
    createdAt: -1,
  });
  return items.map((a) => serializeAnnouncement(a, { includePrivate: true }));
}

export async function createAnnouncement({
  payload,
  actorAdmin,
  ipAddress = '',
}) {
  try {
    const created = await runWithTransaction(async (session) => {
      const normalizedSlug = payload.slug.trim().toLowerCase();
      const existing = await Announcement.findOne({
        slug: normalizedSlug,
      }).session(session);
      if (existing) {
        throw new ApiError(
          409,
          'An announcement with this slug already exists.'
        );
      }

      if (payload.status === 'published') {
        assertBilingualPublishable(payload, 'Announcement');
      }

      const [doc] = await Announcement.create(
        [
          {
            slug: normalizedSlug,
            title: payload.title,
            summary: payload.summary || { en: '', gu: '' },
            description: payload.description || { en: '', gu: '' },
            featuredImage: {
              url: payload.featuredImage?.url ?? null,
              publicId: payload.featuredImage?.publicId ?? null,
              alt: {
                en: payload.featuredImage?.alt?.en ?? '',
                gu: payload.featuredImage?.alt?.gu ?? '',
              },
            },
            priority: payload.priority ?? 0,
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
          action: 'announcement.create',
          resourceType: 'announcement',
          resourceId: doc._id.toString(),
          summary: `Created announcement "${doc.title.en}" (${doc.status})`,
          ipAddress,
        },
        session
      );

      return doc;
    });

    return serializeAnnouncement(created, { includePrivate: true });
  } catch (error) {
    if (error?.code === 11000) {
      throw new ApiError(409, 'An announcement with this slug already exists.');
    }
    throw error;
  }
}

export async function updateAnnouncement({
  id,
  updates,
  actorAdmin,
  ipAddress = '',
}) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, 'Invalid announcement identifier.');
  }

  try {
    const updated = await runWithTransaction(async (session) => {
      const doc = await Announcement.findById(id).session(session);
      if (!doc) throw new ApiError(404, 'Announcement not found.');

      const currentVersion = doc.version ?? 0;
      if (
        updates.expectedVersion !== undefined &&
        updates.expectedVersion !== currentVersion
      ) {
        throw new ApiError(
          409,
          'Announcement was modified concurrently. Please reload.'
        );
      }

      if (updates.slug !== undefined && updates.slug !== doc.slug) {
        const collision = await Announcement.findOne({
          _id: { $ne: doc._id },
          slug: updates.slug,
        }).session(session);
        if (collision) {
          throw new ApiError(
            409,
            'An announcement with this slug already exists.'
          );
        }
        doc.slug = updates.slug;
      }

      const patchBilingual = (target, src) => {
        if (!src) return;
        if (src.en !== undefined) target.en = src.en;
        if (src.gu !== undefined) target.gu = src.gu;
      };

      patchBilingual(doc.title, updates.title);
      patchBilingual(doc.summary, updates.summary);
      patchBilingual(doc.description, updates.description);

      if (updates.priority !== undefined) doc.priority = updates.priority;

      if (updates.featuredImage) {
        doc.featuredImage ??= { url: null, publicId: null, alt: {} };
        if (updates.featuredImage.url !== undefined) {
          doc.featuredImage.url = updates.featuredImage.url;
        }
        if (updates.featuredImage.publicId !== undefined) {
          doc.featuredImage.publicId = updates.featuredImage.publicId;
        }
        if (updates.featuredImage.alt) {
          doc.featuredImage.alt ??= {};
          patchBilingual(doc.featuredImage.alt, updates.featuredImage.alt);
        }
      }

      if (updates.status !== undefined) {
        if (updates.status === 'published') {
          assertBilingualPublishable(doc, 'Announcement');
          if (doc.status !== 'published') doc.publishedAt = new Date();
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
          action: 'announcement.update',
          resourceType: 'announcement',
          resourceId: doc._id.toString(),
          summary: `Updated announcement "${doc.title.en}" (${doc.status})`,
          ipAddress,
        },
        session
      );

      return doc;
    });

    return serializeAnnouncement(updated, { includePrivate: true });
  } catch (error) {
    if (error?.code === 11000) {
      throw new ApiError(409, 'An announcement with this slug already exists.');
    }
    throw error;
  }
}

export async function deleteAnnouncement({ id, actorAdmin, ipAddress = '' }) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, 'Invalid announcement identifier.');
  }

  return runWithTransaction(async (session) => {
    const doc = await Announcement.findById(id).session(session);
    if (!doc) throw new ApiError(404, 'Announcement not found.');

    await Announcement.deleteOne({ _id: doc._id }, { session });

    await recordActivity(
      {
        actor: actorAdmin._id,
        actorEmail: actorAdmin.email,
        actorRole: actorAdmin.role?.name || '',
        action: 'announcement.delete',
        resourceType: 'announcement',
        resourceId: doc._id.toString(),
        summary: `Deleted announcement "${doc.title.en}"`,
        ipAddress,
      },
      session
    );

    return { deletedId: doc._id.toString() };
  });
}
