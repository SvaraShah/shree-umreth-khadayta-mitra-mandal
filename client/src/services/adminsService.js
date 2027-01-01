import { apiClient } from './api.js';

/**
 * Lists administrator accounts via GET /api/admins (requires admins:manage).
 */
export async function fetchAdminUsers(params = {}, { signal } = {}) {
  const cleanParams = {};

  if (params.page !== undefined) cleanParams.page = params.page;
  if (params.limit !== undefined) cleanParams.limit = params.limit;
  if (params.role) cleanParams.role = params.role;
  if (params.isActive === true || params.isActive === 'true') {
    cleanParams.isActive = 'true';
  } else if (params.isActive === false || params.isActive === 'false') {
    cleanParams.isActive = 'false';
  }
  if (params.onboardingStatus) {
    cleanParams.onboardingStatus = params.onboardingStatus;
  }
  if (typeof params.search === 'string' && params.search.trim()) {
    cleanParams.search = params.search.trim();
  }

  const response = await apiClient.get('/admins', {
    params: cleanParams,
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}

/**
 * Creates a pending administrator account and triggers onboarding email via POST /api/admins.
 */
export async function createAdminUser(payload, { signal } = {}) {
  const response = await apiClient.post('/admins', payload, {
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}

/**
 * Updates an administrator's name, role, or activation status via PATCH /api/admins/:id.
 */
export async function updateAdminUser(adminId, payload, { signal } = {}) {
  const response = await apiClient.patch(`/admins/${adminId}`, payload, {
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}

/**
 * Resends onboarding setup link for an active pending administrator via POST /api/admins/:id/resend-setup.
 */
export async function resendAdminSetupInvite(adminId, { signal } = {}) {
  const response = await apiClient.post(`/admins/${adminId}/resend-setup`, {}, {
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}

/**
 * Initiates a password reset email for an active completed administrator via POST /api/admins/:id/reset-password.
 */
export async function initiateAdminPasswordReset(adminId, { signal } = {}) {
  const response = await apiClient.post(
    `/admins/${adminId}/reset-password`,
    {},
    {
      _allowAuthRefresh: true,
      signal,
    }
  );
  return response.data;
}

/**
 * Lists fixed system roles and permissions via GET /api/roles (requires roles:read).
 */
export async function fetchSystemRoles({ signal } = {}) {
  const response = await apiClient.get('/roles', {
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}
