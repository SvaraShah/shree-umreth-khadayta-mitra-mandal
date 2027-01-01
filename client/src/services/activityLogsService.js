import { apiClient } from './api.js';

/**
 * Lists sanitized audit trail entries via GET /api/activity-logs (requires activity:read).
 */
export async function fetchActivityLogs(params = {}, { signal } = {}) {
  const cleanParams = {};

  if (params.page !== undefined) cleanParams.page = params.page;
  if (params.limit !== undefined) cleanParams.limit = params.limit;
  if (typeof params.action === 'string' && params.action.trim()) {
    cleanParams.action = params.action.trim();
  }
  if (typeof params.actor === 'string' && params.actor.trim()) {
    cleanParams.actor = params.actor.trim();
  }
  if (typeof params.resourceType === 'string' && params.resourceType.trim()) {
    cleanParams.resourceType = params.resourceType.trim();
  }
  if (params.fromDate) cleanParams.fromDate = params.fromDate;
  if (params.toDate) cleanParams.toDate = params.toDate;
  if (typeof params.search === 'string' && params.search.trim()) {
    cleanParams.search = params.search.trim();
  }

  const response = await apiClient.get('/activity-logs', {
    params: cleanParams,
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}
