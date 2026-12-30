import axios from 'axios';
import { apiClient } from './api.js';

/**
 * Fetches permission-scoped live dashboard metrics and recent activity from
 * GET /api/dashboard/summary.
 */
export async function fetchDashboardSummary({ signal } = {}) {
  const response = await apiClient.get('/dashboard/summary', {
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}

/**
 * Detects cancelled Axios / AbortController requests so unmounts do not raise UI errors.
 */
export function isRequestCanceled(error) {
  return (
    axios.isCancel(error) ||
    error?.code === 'ERR_CANCELED' ||
    error?.name === 'CanceledError' ||
    error?.name === 'AbortError'
  );
}

/**
 * Formats ISO timestamps consistently for English and Gujarati administrator views.
 */
export function formatDashboardTimestamp(rawValue, language = 'en') {
  if (!rawValue) return null;
  const parsed = new Date(rawValue);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Intl.DateTimeFormat(language === 'gu' ? 'gu-IN' : 'en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(parsed);
}
