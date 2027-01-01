import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  apiClient,
  isPublicUnauthenticatedRequest,
  normalizeRelativeApiPath,
  registerAuthBridge,
  requestAuthRefresh,
  resetAuthBridge,
} from '../services/api.js';
import { logoutAdmin } from '../services/authService.js';

function createDeferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function createAxiosError({
  config,
  status,
  data,
  headers = {},
  code = null,
  message = 'Request failed',
}) {
  const error = new Error(message);
  error.config = config;
  error.code = code;
  error.response = {
    status,
    data,
    headers,
    config,
  };
  return error;
}

describe('API Client Authentication, Normalization & Refresh Concurrency', () => {
  const defaultAdapter = apiClient.defaults.adapter;

  beforeEach(() => {
    resetAuthBridge();
  });

  afterEach(() => {
    apiClient.defaults.adapter = defaultAdapter;
    resetAuthBridge();
  });

  it('normalizes relative API paths across trailing slashes, query strings, and configured base URLs', () => {
    expect(normalizeRelativeApiPath('/auth/refresh')).toBe('/auth/refresh');
    expect(normalizeRelativeApiPath('/auth/refresh/')).toBe('/auth/refresh');
    expect(normalizeRelativeApiPath('/auth/logout/')).toBe('/auth/logout');
    expect(normalizeRelativeApiPath('/auth/refresh/?next=/admin')).toBe(
      '/auth/refresh'
    );
    expect(
      normalizeRelativeApiPath(
        'http://localhost:5000/api/auth/refresh/?foo=bar',
        'http://localhost:5000/api'
      )
    ).toBe('/auth/refresh');
    expect(
      normalizeRelativeApiPath(
        'https://api.mandal.org/v2/auth/logout/',
        'https://api.mandal.org/v2/'
      )
    ).toBe('/auth/logout');
    expect(normalizeRelativeApiPath('/enquiries/?status=new')).toBe(
      '/enquiries'
    );
    expect(normalizeRelativeApiPath('/')).toBe('/');
    expect(normalizeRelativeApiPath('')).toBe('/');

    expect(isPublicUnauthenticatedRequest('/health', 'GET')).toBe(true);
    expect(isPublicUnauthenticatedRequest('/settings/public', 'GET')).toBe(
      true
    );
    expect(isPublicUnauthenticatedRequest('/pages/public/about', 'GET')).toBe(
      true
    );
    expect(isPublicUnauthenticatedRequest('/enquiries', 'POST')).toBe(true);
    expect(isPublicUnauthenticatedRequest('/enquiries', 'GET')).toBe(false);
    expect(isPublicUnauthenticatedRequest('/settings', 'GET')).toBe(false);
    expect(isPublicUnauthenticatedRequest('/pages', 'GET')).toBe(false);
  });

  it('enforces CSRF header on /auth/refresh and /auth/logout including trailing-slash variants', async () => {
    const recordedRequests = [];
    registerAuthBridge({
      getAccessToken: () => 'in-memory-jwt-token',
    });

    apiClient.defaults.adapter = async (config) => {
      recordedRequests.push({
        url: config.url,
        auth: config.headers?.Authorization || config.headers?.get?.('Authorization'),
        csrf:
          config.headers?.['X-Requested-With'] ||
          config.headers?.get?.('X-Requested-With'),
        withCredentials: config.withCredentials,
      });

      if (normalizeRelativeApiPath(config.url) === '/auth/refresh') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: {
              accessToken: 'refreshed-jwt',
              admin: { id: 'admin-1', email: 'admin@mandal.org' },
            },
          },
        };
      }

      return {
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
        data: { success: true },
      };
    };

    await apiClient.get('/pages');
    await requestAuthRefresh();
    await apiClient.post('/auth/refresh/', undefined, { _skipAuthRefresh: true });
    await logoutAdmin();
    await apiClient.post('/auth/logout/', undefined, { _skipAuthRefresh: true });

    expect(recordedRequests).toHaveLength(5);
    expect(recordedRequests[0]).toMatchObject({
      url: '/pages',
      auth: 'Bearer in-memory-jwt-token',
      withCredentials: true,
    });
    for (const idx of [1, 2, 3, 4]) {
      expect(recordedRequests[idx].csrf).toBe('XMLHttpRequest');
      expect(recordedRequests[idx].withCredentials).toBe(true);
      expect(recordedRequests[idx].auth).toBeUndefined();
    }
  });

  it('never attaches Bearer token or triggers refresh for public endpoints even while an admin is authenticated', async () => {
    const observed = [];
    let refreshCalls = 0;

    registerAuthBridge({
      getAccessToken: () => 'active-admin-jwt',
    });

    apiClient.defaults.adapter = async (config) => {
      const normalized = normalizeRelativeApiPath(config.url, config.baseURL);
      observed.push({
        method: (config.method || 'get').toUpperCase(),
        url: config.url,
        auth: config.headers?.Authorization || config.headers?.get?.('Authorization'),
      });

      if (normalized === '/auth/refresh') {
        refreshCalls += 1;
      }

      if (
        normalized === '/health' ||
        normalized === '/settings/public' ||
        normalized.startsWith('/pages/public/') ||
        (normalized === '/enquiries' &&
          (config.method || 'get').toUpperCase() === 'POST')
      ) {
        throw createAxiosError({
          config,
          status: 401,
          data: { success: false, message: 'Public endpoint rejected.' },
        });
      }

      return {
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
        data: { success: true, path: normalized },
      };
    };

    await expect(apiClient.get('/health')).rejects.toMatchObject({ status: 401 });
    await expect(apiClient.get('/settings/public?lang=gu')).rejects.toMatchObject({
      status: 401,
    });
    await expect(apiClient.get('/pages/public/about/')).rejects.toMatchObject({
      status: 401,
    });
    await expect(
      apiClient.post('/enquiries', {
        fullName: 'Visitor',
        email: 'visitor@example.com',
        subject: 'Question',
        message: 'Public contact enquiry body text.',
      })
    ).rejects.toMatchObject({ status: 401 });

    // Admin protected endpoints using same /enquiries, /pages, /settings prefixes MUST still carry Bearer
    const adminEnquiryRes = await apiClient.get('/enquiries?status=new');
    const adminSettingsRes = await apiClient.get('/settings');
    const adminPagesRes = await apiClient.get('/pages');

    expect(refreshCalls).toBe(0);
    expect(adminEnquiryRes.data.path).toBe('/enquiries');
    expect(adminSettingsRes.data.path).toBe('/settings');
    expect(adminPagesRes.data.path).toBe('/pages');

    expect(observed.slice(0, 4).every((entry) => entry.auth === undefined)).toBe(
      true
    );
    expect(
      observed
        .slice(4)
        .every((entry) => entry.auth === 'Bearer active-admin-jwt')
    ).toBe(true);
  });

  it('strips raw Axios error/config and does not retain passwords or tokens on normalized errors', async () => {
    const sensitivePassword = 'SuperSecretPassword!99';

    apiClient.defaults.adapter = async (config) => {
      throw createAxiosError({
        config,
        status: 400,
        code: 'ERR_BAD_REQUEST',
        headers: { 'x-request-id': 'req-12345' },
        data: {
          success: false,
          message: 'Request validation failed.',
          details: [{ field: 'newPassword', message: 'Password too weak.' }],
        },
      });
    };

    let caughtError;
    try {
      await apiClient.post('/auth/login', {
        email: 'admin@mandal.org',
        password: sensitivePassword,
      });
    } catch (err) {
      caughtError = err;
    }

    expect(caughtError).toBeDefined();
    expect(caughtError.status).toBe(400);
    expect(caughtError.code).toBe('ERR_BAD_REQUEST');
    expect(caughtError.message).toBe('Request validation failed.');
    expect(caughtError.details).toEqual([
      { field: 'newPassword', message: 'Password too weak.' },
    ]);
    expect(caughtError.requestId).toBe('req-12345');
    expect(caughtError.raw).toBeUndefined();
    expect(caughtError.config).toBeUndefined();
    expect(JSON.stringify(caughtError)).not.toContain(sensitivePassword);
  });

  it('shares exactly one refresh request across five simultaneous 401 responses and retries all five', async () => {
    let currentToken = 'expired-token';
    let refreshCalls = 0;
    const refreshDeferred = createDeferred();
    const onSessionRefreshed = vi.fn((session) => {
      currentToken = session.accessToken;
    });

    registerAuthBridge({
      getAccessToken: () => currentToken,
      onSessionRefreshed,
    });

    apiClient.defaults.adapter = async (config) => {
      const normalized = normalizeRelativeApiPath(config.url, config.baseURL);
      const authHeader =
        config.headers?.Authorization || config.headers?.get?.('Authorization');

      if (normalized === '/auth/refresh') {
        refreshCalls += 1;
        return refreshDeferred.promise.then((sessionData) => ({
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: sessionData },
        }));
      }

      if (authHeader !== 'Bearer fresh-token-5x') {
        throw createAxiosError({
          config,
          status: 401,
          data: { success: false, message: 'Token expired.' },
        });
      }

      return {
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
        data: { ok: true, path: normalized },
      };
    };

    const requestsPromise = Promise.all([
      apiClient.get('/admins'),
      apiClient.get('/enquiries'),
      apiClient.get('/pages'),
      apiClient.get('/settings'),
      apiClient.get('/activity-logs'),
    ]);

    await vi.waitFor(() => {
      expect(refreshCalls).toBe(1);
    });

    refreshDeferred.resolve({
      accessToken: 'fresh-token-5x',
      admin: { id: 'admin-1', fullName: 'Admin' },
    });

    const responses = await requestsPromise;

    expect(refreshCalls).toBe(1);
    expect(onSessionRefreshed).toHaveBeenCalledTimes(1);
    expect(responses.map((r) => r.data)).toEqual([
      { ok: true, path: '/admins' },
      { ok: true, path: '/enquiries' },
      { ok: true, path: '/pages' },
      { ok: true, path: '/settings' },
      { ok: true, path: '/activity-logs' },
    ]);
  });

  it('retries at most once when original request still returns 401 after refresh', async () => {
    let protectedCalls = 0;
    let refreshCalls = 0;

    registerAuthBridge({
      getAccessToken: () => 'token-v1',
      onSessionRefreshed: vi.fn(),
    });

    apiClient.defaults.adapter = async (config) => {
      if (normalizeRelativeApiPath(config.url) === '/auth/refresh') {
        refreshCalls += 1;
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: {
              accessToken: 'token-v2',
              admin: { id: 'admin-1' },
            },
          },
        };
      }

      protectedCalls += 1;
      throw createAxiosError({
        config,
        status: 401,
        data: { success: false, message: 'Unauthorized.' },
      });
    };

    await expect(apiClient.get('/pages')).rejects.toMatchObject({
      status: 401,
      message: 'Unauthorized.',
    });

    expect(refreshCalls).toBe(1);
    expect(protectedCalls).toBe(2);
  });

  it('clears session when /auth/refresh returns HTTP 401 or fails with a network error', async () => {
    const onSessionCleared = vi.fn();
    registerAuthBridge({
      getAccessToken: () => 'stale-token',
      onSessionCleared,
    });

    let failureMode = '401';
    apiClient.defaults.adapter = async (config) => {
      if (normalizeRelativeApiPath(config.url) === '/auth/refresh') {
        if (failureMode === 'network') {
          const netErr = new Error('Network Error');
          netErr.code = 'ERR_NETWORK';
          netErr.config = config;
          throw netErr;
        }
        throw createAxiosError({
          config,
          status: 401,
          data: { success: false, message: 'Refresh token reuse detected.' },
        });
      }

      throw createAxiosError({
        config,
        status: 401,
        data: { success: false, message: 'Session expired.' },
      });
    };

    await expect(
      apiClient.get('/auth/me', { _allowAuthRefresh: true })
    ).rejects.toMatchObject({
      status: 401,
      message: 'Refresh token reuse detected.',
    });
    expect(onSessionCleared).toHaveBeenCalledTimes(1);

    failureMode = 'network';
    await expect(
      apiClient.get('/auth/me', { _allowAuthRefresh: true })
    ).rejects.toMatchObject({
      status: null,
      code: 'ERR_NETWORK',
      message: 'Network Error',
    });
    expect(onSessionCleared).toHaveBeenCalledTimes(2);
  });

  it('aborts stale refresh restoration and retry when session epoch increments mid-refresh', async () => {
    let epoch = 1;
    let protectedCalls = 0;
    const refreshDeferred = createDeferred();
    const onSessionRefreshed = vi.fn();
    const onSessionCleared = vi.fn();

    registerAuthBridge({
      getAccessToken: () => 'token-epoch-1',
      getSessionEpoch: () => epoch,
      onSessionRefreshed,
      onSessionCleared,
    });

    apiClient.defaults.adapter = async (config) => {
      if (normalizeRelativeApiPath(config.url) === '/auth/refresh') {
        return refreshDeferred.promise.then((sessionData) => ({
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: sessionData },
        }));
      }

      protectedCalls += 1;
      throw createAxiosError({
        config,
        status: 401,
        data: { success: false, message: 'Token expired.' },
      });
    };

    const requestPromise = apiClient.get('/admins');

    await vi.waitFor(() => {
      expect(protectedCalls).toBe(1);
    });

    // Simulate logout incrementing session epoch before refresh resolves
    epoch = 2;
    refreshDeferred.resolve({
      accessToken: 'stale-refreshed-jwt',
      admin: { id: 'admin-1' },
    });

    await expect(requestPromise).rejects.toMatchObject({
      status: 401,
      code: 'SESSION_INVALIDATED',
    });
    expect(onSessionRefreshed).not.toHaveBeenCalled();
    expect(onSessionCleared).not.toHaveBeenCalled();
    expect(protectedCalls).toBe(1);
  });

  it('does not trigger /auth/refresh or clear session when /auth/change-password rejects 401 for wrong current password', async () => {
    let refreshCalls = 0;
    let changePasswordCalls = 0;
    const onSessionCleared = vi.fn();

    registerAuthBridge({
      getAccessToken: () => 'valid-jwt-token',
      getSessionEpoch: () => 5,
      onSessionCleared,
    });

    apiClient.defaults.adapter = async (config) => {
      if (normalizeRelativeApiPath(config.url) === '/auth/refresh') {
        refreshCalls += 1;
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: { accessToken: 'new-jwt', admin: { id: 'a1' } } },
        };
      }
      if (normalizeRelativeApiPath(config.url) === '/auth/change-password') {
        changePasswordCalls += 1;
        throw createAxiosError({
          config,
          status: 401,
          data: { success: false, message: 'Current password is incorrect.' },
        });
      }
      throw new Error(`Unexpected request: ${config.url}`);
    };

    await expect(
      apiClient.patch('/auth/change-password', {
        currentPassword: 'WrongPassword!1',
        newPassword: 'NewStrongPassword!123',
      })
    ).rejects.toMatchObject({
      status: 401,
      message: 'Current password is incorrect.',
    });

    expect(changePasswordCalls).toBe(1);
    expect(refreshCalls).toBe(0);
    expect(onSessionCleared).not.toHaveBeenCalled();
  });
});
