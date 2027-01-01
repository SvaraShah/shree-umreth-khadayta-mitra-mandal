import { apiClient } from './api.js';

/**
 * Lists CMS pages for authorized admins via GET /api/pages (requires pages:read;
 * isDeleted=true requires pages:manage).
 */
export async function listAdminPages(params = {}, { signal } = {}) {
  const cleanParams = {};

  if (params.page !== undefined) cleanParams.page = params.page;
  if (params.limit !== undefined) cleanParams.limit = params.limit;
  if (params.status) cleanParams.status = params.status;
  if (params.slug) cleanParams.slug = params.slug;
  if (typeof params.search === 'string' && params.search.trim()) {
    cleanParams.search = params.search.trim();
  }
  if (params.isDeleted === true || params.isDeleted === 'true') {
    cleanParams.isDeleted = 'true';
  }
  if (params.sortBy) cleanParams.sortBy = params.sortBy;
  if (params.sortOrder) cleanParams.sortOrder = params.sortOrder;

  const response = await apiClient.get('/pages', {
    params: cleanParams,
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}

/**
 * Fetches a single non-deleted CMS page via GET /api/pages/:id (pages:read).
 */
export async function getAdminPageById(pageId, { signal } = {}) {
  const response = await apiClient.get(`/pages/${pageId}`, {
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}

/**
 * Creates a new draft CMS page via POST /api/pages (pages:manage).
 */
export async function createAdminPage(payload, { signal } = {}) {
  const response = await apiClient.post('/pages', payload, {
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}

/**
 * Updates fields or lifecycle status of a CMS page via PATCH /api/pages/:id (pages:manage).
 */
export async function updateAdminPage(pageId, payload, { signal } = {}) {
  const response = await apiClient.patch(`/pages/${pageId}`, payload, {
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}

/**
 * Soft-deletes an eligible non-system CMS page via DELETE /api/pages/:id (pages:manage).
 */
export async function softDeleteAdminPage(pageId, { signal } = {}) {
  const response = await apiClient.delete(`/pages/${pageId}`, {
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}

/**
 * Fetches a single published public CMS page by slug via GET /api/pages/public/:slug.
 * Never returns drafts or deleted records.
 */
export async function fetchPublicPageBySlug(slug, { signal } = {}) {
  const cleanSlug = String(slug || '').trim().toLowerCase();
  const response = await apiClient.get(
    `/pages/public/${encodeURIComponent(cleanSlug)}`,
    {
      _skipAuthHeader: true,
      _skipAuthRefresh: true,
      signal,
    }
  );
  return response.data;
}
