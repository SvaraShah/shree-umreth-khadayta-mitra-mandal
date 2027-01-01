import { apiClient } from './api.js';

export const MEDIA_CATEGORIES = Object.freeze([
  'general',
  'presidents',
  'committee',
  'events',
  'gallery',
  'banners',
]);

export const ALLOWED_IMAGE_MIME_TYPES = Object.freeze([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const MAX_IMAGE_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_BULK_IMAGE_COUNT = 10;

export function validateClientImageFile(file) {
  if (!file) return 'required';
  const type = String(file.type || '').toLowerCase();
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(type)) {
    return 'invalidType';
  }
  if (typeof file.size === 'number' && file.size > MAX_IMAGE_FILE_BYTES) {
    return 'tooLarge';
  }
  return null;
}

export async function listMediaAssets(params = {}, { signal } = {}) {
  const cleanParams = {
    page: params.page ?? 1,
    limit: params.limit ?? 24,
  };
  if (params.category) cleanParams.category = params.category;
  if (typeof params.search === 'string' && params.search.trim()) {
    cleanParams.search = params.search.trim();
  }
  if (params.isArchived !== undefined) {
    cleanParams.isArchived = params.isArchived ? 'true' : 'false';
  }

  const response = await apiClient.get('/media', {
    params: cleanParams,
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}

export async function uploadSingleMedia(
  file,
  { category = 'general', altEn = '', altGu = '', captionEn = '', captionGu = '', onUploadProgress, signal } = {}
) {
  const formData = new FormData();
  formData.append('category', category);
  if (altEn) formData.append('altEn', altEn);
  if (altGu) formData.append('altGu', altGu);
  if (captionEn) formData.append('captionEn', captionEn);
  if (captionGu) formData.append('captionGu', captionGu);
  formData.append('file', file);

  const response = await apiClient.post('/media/upload', formData, {
    headers: { 'Content-Type': undefined },
    timeout: 60000,
    _allowAuthRefresh: true,
    onUploadProgress,
    signal,
  });
  return response.data;
}

export async function uploadBulkMedia(
  files = [],
  { category = 'gallery', onUploadProgress, signal } = {}
) {
  const formData = new FormData();
  formData.append('category', category);
  files.forEach((file) => {
    formData.append('files', file);
  });

  const response = await apiClient.post('/media/upload-bulk', formData, {
    headers: { 'Content-Type': undefined },
    timeout: 120000,
    _allowAuthRefresh: true,
    onUploadProgress,
    signal,
  });
  return response.data;
}

export async function updateMediaMetadata(assetId, payload, { signal } = {}) {
  const response = await apiClient.patch(`/media/${assetId}`, payload, {
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}

export async function replaceMediaFile(
  assetId,
  file,
  { onUploadProgress, signal } = {}
) {
  const formData = new FormData();
  formData.append('file', file);

  const response = await apiClient.post(`/media/${assetId}/replace`, formData, {
    headers: { 'Content-Type': undefined },
    timeout: 60000,
    _allowAuthRefresh: true,
    onUploadProgress,
    signal,
  });
  return response.data;
}

export async function deleteMediaAsset(assetId, { signal } = {}) {
  const response = await apiClient.delete(`/media/${assetId}`, {
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}
