import {
  createAnnouncement,
  createEvent,
  deleteAnnouncement,
  deleteEvent,
  getPublicAnnouncementBySlug,
  getPublicAnnouncements,
  getPublicEventBySlug,
  getPublicEvents,
  listAdminAnnouncements,
  listAdminEvents,
  updateAnnouncement,
  updateEvent,
} from '../services/eventsAnnouncementsService.js';

export async function getPublicEventsHandler(_req, res, next) {
  try {
    const events = await getPublicEvents();
    res.status(200).json({ success: true, data: { events } });
  } catch (error) {
    next(error);
  }
}

export async function getPublicEventBySlugHandler(req, res, next) {
  try {
    const event = await getPublicEventBySlug(req.params.slug);
    res.status(200).json({ success: true, data: { event } });
  } catch (error) {
    next(error);
  }
}

export async function listAdminEventsHandler(_req, res, next) {
  try {
    const events = await listAdminEvents();
    res.status(200).json({ success: true, data: { events } });
  } catch (error) {
    next(error);
  }
}

export async function createEventHandler(req, res, next) {
  try {
    const event = await createEvent({
      payload: req.body,
      actorAdmin: req.admin,
      ipAddress: req.ip || '',
    });
    res.status(201).json({ success: true, data: { event } });
  } catch (error) {
    next(error);
  }
}

export async function updateEventHandler(req, res, next) {
  try {
    const event = await updateEvent({
      id: req.params.id,
      updates: req.body,
      actorAdmin: req.admin,
      ipAddress: req.ip || '',
    });
    res.status(200).json({ success: true, data: { event } });
  } catch (error) {
    next(error);
  }
}

export async function deleteEventHandler(req, res, next) {
  try {
    const result = await deleteEvent({
      id: req.params.id,
      actorAdmin: req.admin,
      ipAddress: req.ip || '',
    });
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}

export async function getPublicAnnouncementsHandler(_req, res, next) {
  try {
    const announcements = await getPublicAnnouncements();
    res.status(200).json({ success: true, data: { announcements } });
  } catch (error) {
    next(error);
  }
}

export async function getPublicAnnouncementBySlugHandler(req, res, next) {
  try {
    const announcement = await getPublicAnnouncementBySlug(req.params.slug);
    res.status(200).json({ success: true, data: { announcement } });
  } catch (error) {
    next(error);
  }
}

export async function listAdminAnnouncementsHandler(_req, res, next) {
  try {
    const announcements = await listAdminAnnouncements();
    res.status(200).json({ success: true, data: { announcements } });
  } catch (error) {
    next(error);
  }
}

export async function createAnnouncementHandler(req, res, next) {
  try {
    const announcement = await createAnnouncement({
      payload: req.body,
      actorAdmin: req.admin,
      ipAddress: req.ip || '',
    });
    res.status(201).json({ success: true, data: { announcement } });
  } catch (error) {
    next(error);
  }
}

export async function updateAnnouncementHandler(req, res, next) {
  try {
    const announcement = await updateAnnouncement({
      id: req.params.id,
      updates: req.body,
      actorAdmin: req.admin,
      ipAddress: req.ip || '',
    });
    res.status(200).json({ success: true, data: { announcement } });
  } catch (error) {
    next(error);
  }
}

export async function deleteAnnouncementHandler(req, res, next) {
  try {
    const result = await deleteAnnouncement({
      id: req.params.id,
      actorAdmin: req.admin,
      ipAddress: req.ip || '',
    });
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}
