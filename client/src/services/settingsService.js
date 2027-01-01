import { apiClient } from './api.js';

/**
 * Fetches safe public site settings via GET /api/settings/public (no auth required).
 */
export async function fetchPublicSettings({ signal } = {}) {
  const response = await apiClient.get('/settings/public', {
    _skipAuthHeader: true,
    _skipAuthRefresh: true,
    signal,
  });
  return response.data;
}

/**
 * Fetches full administrative site settings via GET /api/settings (requires settings:read).
 */
export async function fetchAdminSettings({ signal } = {}) {
  const response = await apiClient.get('/settings', {
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}

/**
 * Updates site settings with optimistic concurrency via PATCH /api/settings (requires settings:manage).
 */
export async function updateAdminSettings(payload, { signal } = {}) {
  const response = await apiClient.patch('/settings', payload, {
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}
