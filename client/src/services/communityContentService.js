import { apiClient } from './api.js';

// Public fetchers
export async function fetchPublicGallery({ signal } = {}) {
  const response = await apiClient.get('/gallery/public', {
    _skipAuthHeader: true,
    _skipAuthRefresh: true,
    signal,
  });
  return response.data;
}

export async function fetchPublicEvents({ signal } = {}) {
  const response = await apiClient.get('/events/public', {
    _skipAuthHeader: true,
    _skipAuthRefresh: true,
    signal,
  });
  return response.data;
}

export async function fetchPublicEventBySlug(slug, { signal } = {}) {
  const response = await apiClient.get(
    `/events/public/${encodeURIComponent(String(slug || '').trim().toLowerCase())}`,
    {
      _skipAuthHeader: true,
      _skipAuthRefresh: true,
      signal,
    }
  );
  return response.data;
}

export async function fetchPublicAnnouncements({ signal } = {}) {
  const response = await apiClient.get('/announcements/public', {
    _skipAuthHeader: true,
    _skipAuthRefresh: true,
    signal,
  });
  return response.data;
}

export async function fetchPublicAnnouncementBySlug(slug, { signal } = {}) {
  const response = await apiClient.get(
    `/announcements/public/${encodeURIComponent(String(slug || '').trim().toLowerCase())}`,
    {
      _skipAuthHeader: true,
      _skipAuthRefresh: true,
      signal,
    }
  );
  return response.data;
}

// Admin Gallery
export async function listAdminAlbums({ signal } = {}) {
  const response = await apiClient.get('/gallery/albums', {
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}

export async function createAlbum(payload, { signal } = {}) {
  const response = await apiClient.post('/gallery/albums', payload, {
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}

export async function updateAlbum(id, payload, { signal } = {}) {
  const response = await apiClient.patch(`/gallery/albums/${id}`, payload, {
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}

export async function deleteAlbum(id, { signal } = {}) {
  const response = await apiClient.delete(`/gallery/albums/${id}`, {
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}

export async function listAlbumImages(albumId, { signal } = {}) {
  const response = await apiClient.get(`/gallery/albums/${albumId}/images`, {
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}

export async function addImagesToAlbum(albumId, images, { signal } = {}) {
  const response = await apiClient.post(
    `/gallery/albums/${albumId}/images`,
    { images },
    {
      _allowAuthRefresh: true,
      signal,
    }
  );
  return response.data;
}

export async function updateGalleryImage(id, payload, { signal } = {}) {
  const response = await apiClient.patch(`/gallery/images/${id}`, payload, {
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}

export async function deleteGalleryImage(id, { signal } = {}) {
  const response = await apiClient.delete(`/gallery/images/${id}`, {
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}

// Admin Events
export async function listAdminEvents({ signal } = {}) {
  const response = await apiClient.get('/events', {
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}

export async function createEvent(payload, { signal } = {}) {
  const response = await apiClient.post('/events', payload, {
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}

export async function updateEvent(id, payload, { signal } = {}) {
  const response = await apiClient.patch(`/events/${id}`, payload, {
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}

export async function deleteEvent(id, { signal } = {}) {
  const response = await apiClient.delete(`/events/${id}`, {
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}

// Admin Announcements
export async function listAdminAnnouncements({ signal } = {}) {
  const response = await apiClient.get('/announcements', {
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}

export async function createAnnouncement(payload, { signal } = {}) {
  const response = await apiClient.post('/announcements', payload, {
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}

export async function updateAnnouncement(id, payload, { signal } = {}) {
  const response = await apiClient.patch(`/announcements/${id}`, payload, {
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}

export async function deleteAnnouncement(id, { signal } = {}) {
  const response = await apiClient.delete(`/announcements/${id}`, {
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}
