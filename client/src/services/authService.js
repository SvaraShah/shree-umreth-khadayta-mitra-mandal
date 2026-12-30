import { apiClient, requestAuthRefresh } from './api.js';

export async function loginAdmin({ email, password }) {
  const response = await apiClient.post(
    '/auth/login',
    {
      email: String(email || '').trim().toLowerCase(),
      password: String(password || ''),
    },
    {
      _skipAuthHeader: true,
      _skipAuthRefresh: true,
    }
  );
  return response.data;
}

export async function refreshAdminSession(expectedEpoch = null) {
  return requestAuthRefresh(expectedEpoch);
}

export async function logoutAdmin() {
  const response = await apiClient.post('/auth/logout', undefined, {
    headers: {
      'X-Requested-With': 'XMLHttpRequest',
    },
    _skipAuthHeader: true,
    _skipAuthRefresh: true,
  });
  return response.data;
}

export async function fetchCurrentAdmin() {
  const response = await apiClient.get('/auth/me', {
    _allowAuthRefresh: true,
  });
  return response.data;
}

export async function changeAdminPassword({ currentPassword, newPassword }) {
  const response = await apiClient.patch('/auth/change-password', {
    currentPassword: String(currentPassword || ''),
    newPassword: String(newPassword || ''),
  });
  return response.data;
}

export async function resetAdminPassword({ token, newPassword }) {
  const response = await apiClient.post(
    '/auth/reset-password',
    {
      token: String(token || '').trim(),
      newPassword: String(newPassword || ''),
    },
    {
      _skipAuthHeader: true,
      _skipAuthRefresh: true,
    }
  );
  return response.data;
}

export async function setupAdminPassword({ token, newPassword }) {
  const response = await apiClient.post(
    '/auth/setup-password',
    {
      token: String(token || '').trim(),
      newPassword: String(newPassword || ''),
    },
    {
      _skipAuthHeader: true,
      _skipAuthRefresh: true,
    }
  );
  return response.data;
}
