import axios from 'axios';

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api'
).replace(/\/+$/, '');

const REFRESH_EXCLUDED_PATHS = new Set([
  '/auth/login',
  '/auth/refresh',
  '/auth/logout',
  '/auth/reset-password',
  '/auth/setup-password',
]);

const CSRF_REQUIRED_PATHS = new Set(['/auth/refresh', '/auth/logout']);

let authBridge = {
  getAccessToken: () => null,
  getSessionEpoch: () => 0,
  onSessionRefreshed: null,
  onSessionCleared: null,
};

let activeRefresh = null;

export function normalizeRelativeApiPath(url = '', baseUrl = API_BASE_URL) {
  if (typeof url !== 'string') return '/';
  let candidate = url.trim();
  if (!candidate) return '/';

  const normalizedBase = String(baseUrl || API_BASE_URL)
    .trim()
    .replace(/\/+$/, '');

  if (normalizedBase && candidate.startsWith(normalizedBase)) {
    candidate = candidate.slice(normalizedBase.length);
  } else if (/^https?:\/\//i.test(candidate)) {
    try {
      const parsed = new URL(candidate);
      candidate = `${parsed.pathname}${parsed.search}${parsed.hash}`;
      if (normalizedBase.startsWith('/')) {
        if (candidate.startsWith(normalizedBase)) {
          candidate = candidate.slice(normalizedBase.length);
        }
      } else if (/^https?:\/\//i.test(normalizedBase)) {
        const basePath = new URL(normalizedBase).pathname.replace(/\/+$/, '');
        if (basePath && candidate.startsWith(basePath)) {
          candidate = candidate.slice(basePath.length);
        }
      }
    } catch {
      // Keep original string for downstream parsing below.
    }
  }

  const hashIndex = candidate.indexOf('#');
  if (hashIndex !== -1) {
    candidate = candidate.slice(0, hashIndex);
  }

  const queryIndex = candidate.indexOf('?');
  if (queryIndex !== -1) {
    candidate = candidate.slice(0, queryIndex);
  }

  let path = candidate.startsWith('/') ? candidate : `/${candidate}`;
  if (path.length > 1) {
    path = path.replace(/\/+$/, '') || '/';
  }
  return path;
}

export function isPublicUnauthenticatedRequest(relativePath, method = 'GET') {
  const normalizedMethod = String(method || 'GET').toUpperCase();

  if (relativePath === '/health' && normalizedMethod === 'GET') {
    return true;
  }
  if (
    (relativePath === '/settings/public' ||
      relativePath === '/presidents/public' ||
      relativePath === '/committee/public' ||
      relativePath === '/gallery/public' ||
      relativePath === '/events/public' ||
      relativePath === '/announcements/public' ||
      relativePath.startsWith('/pages/public/') ||
      relativePath.startsWith('/events/public/') ||
      relativePath.startsWith('/announcements/public/')) &&
    normalizedMethod === 'GET'
  ) {
    return true;
  }
  if (relativePath === '/enquiries' && normalizedMethod === 'POST') {
    return true;
  }
  return false;
}

function sanitizeErrorDetails(details) {
  if (!Array.isArray(details)) return [];
  return details
    .filter((item) => item && typeof item === 'object')
    .map((item) => ({
      field: typeof item.field === 'string' ? item.field : 'root',
      message:
        typeof item.message === 'string'
          ? item.message
          : 'Invalid request field.',
    }));
}

function normalizeAxiosError(error) {
  const responseData = error?.response?.data;
  const responseHeaders = error?.response?.headers;

  const normalizedMessage =
    (typeof responseData?.message === 'string' && responseData.message) ||
    (typeof error?.message === 'string' && error.message) ||
    'Unable to communicate with the server.';

  const normalizedError = new Error(normalizedMessage);
  normalizedError.status = error?.response?.status ?? null;
  normalizedError.code =
    (typeof responseData?.code === 'string' && responseData.code) ||
    (typeof error?.code === 'string' && error.code) ||
    null;
  normalizedError.details = sanitizeErrorDetails(responseData?.details);

  const headerRequestId =
    typeof responseHeaders?.get === 'function'
      ? responseHeaders.get('x-request-id')
      : responseHeaders?.['x-request-id'];

  if (typeof responseData?.requestId === 'string' && responseData.requestId) {
    normalizedError.requestId = responseData.requestId;
  } else if (typeof headerRequestId === 'string' && headerRequestId) {
    normalizedError.requestId = headerRequestId;
  }

  return normalizedError;
}

function createSessionInvalidatedError() {
  const err = new Error('Session invalidated before refresh completed.');
  err.status = 401;
  err.code = 'SESSION_INVALIDATED';
  err.details = [];
  return err;
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
});

export function registerAuthBridge(handlers = {}) {
  authBridge = {
    getAccessToken:
      typeof handlers.getAccessToken === 'function'
        ? handlers.getAccessToken
        : () => null,
    getSessionEpoch:
      typeof handlers.getSessionEpoch === 'function'
        ? handlers.getSessionEpoch
        : () => 0,
    onSessionRefreshed:
      typeof handlers.onSessionRefreshed === 'function'
        ? handlers.onSessionRefreshed
        : null,
    onSessionCleared:
      typeof handlers.onSessionCleared === 'function'
        ? handlers.onSessionCleared
        : null,
  };

  return () => {
    authBridge = {
      getAccessToken: () => null,
      getSessionEpoch: () => 0,
      onSessionRefreshed: null,
      onSessionCleared: null,
    };
  };
}

export function resetAuthBridge() {
  authBridge = {
    getAccessToken: () => null,
    getSessionEpoch: () => 0,
    onSessionRefreshed: null,
    onSessionCleared: null,
  };
  activeRefresh = null;
}

export async function requestAuthRefresh(expectedEpoch = null) {
  const requestedEpoch =
    expectedEpoch !== null
      ? expectedEpoch
      : (authBridge.getSessionEpoch?.() ?? 0);

  if (activeRefresh && activeRefresh.startEpoch === requestedEpoch) {
    return activeRefresh.promise;
  }

  const startEpoch = requestedEpoch;

  const promise = apiClient
    .post('/auth/refresh', undefined, {
      headers: {
        'X-Requested-With': 'XMLHttpRequest',
      },
      _skipAuthHeader: true,
      _skipAuthRefresh: true,
    })
    .then((response) => {
      const currentEpoch = authBridge.getSessionEpoch?.() ?? 0;
      if (currentEpoch !== startEpoch) {
        throw createSessionInvalidatedError();
      }

      const sessionData = response?.data?.data || {};
      if (!sessionData.accessToken || !sessionData.admin) {
        throw new Error('Malformed session refresh response.');
      }

      authBridge.onSessionRefreshed?.(sessionData, startEpoch);
      return sessionData;
    })
    .catch((error) => {
      const currentEpoch = authBridge.getSessionEpoch?.() ?? 0;
      if (currentEpoch === startEpoch) {
        authBridge.onSessionCleared?.(startEpoch);
      }
      throw error;
    })
    .finally(() => {
      if (activeRefresh && activeRefresh.promise === promise) {
        activeRefresh = null;
      }
    });

  activeRefresh = { startEpoch, promise };
  return promise;
}

apiClient.interceptors.request.use((config) => {
  const nextConfig = config;
  nextConfig.headers = nextConfig.headers || {};

  const relativePath = normalizeRelativeApiPath(
    nextConfig.url,
    nextConfig.baseURL
  );
  const method = nextConfig.method || 'GET';

  if (CSRF_REQUIRED_PATHS.has(relativePath)) {
    if (typeof nextConfig.headers.set === 'function') {
      nextConfig.headers.set('X-Requested-With', 'XMLHttpRequest');
    } else {
      nextConfig.headers['X-Requested-With'] = 'XMLHttpRequest';
    }
  }

  const isPublicEndpoint = isPublicUnauthenticatedRequest(relativePath, method);
  const shouldAttachToken =
    !nextConfig._skipAuthHeader &&
    !REFRESH_EXCLUDED_PATHS.has(relativePath) &&
    !isPublicEndpoint;

  if (nextConfig._requestEpoch === undefined) {
    nextConfig._requestEpoch = authBridge.getSessionEpoch?.() ?? 0;
  }

  if (shouldAttachToken) {
    const token = authBridge.getAccessToken?.();
    if (token) {
      if (typeof nextConfig.headers.set === 'function') {
        nextConfig.headers.set('Authorization', `Bearer ${token}`);
      } else {
        nextConfig.headers.Authorization = `Bearer ${token}`;
      }
      nextConfig._hadAccessToken = true;
    }
  }

  return nextConfig;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error?.config;
    const status = error?.response?.status;
    const relativePath = normalizeRelativeApiPath(
      originalRequest?.url,
      originalRequest?.baseURL
    );
    const method = originalRequest?.method || 'GET';
    const isPublicEndpoint = isPublicUnauthenticatedRequest(
      relativePath,
      method
    );

    const requestEpoch = originalRequest?._requestEpoch ?? 0;
    const currentEpoch = authBridge.getSessionEpoch?.() ?? 0;
    const responseMessage = String(error?.response?.data?.message || '');
    const isIncorrectCurrentPassword =
      relativePath === '/auth/change-password' &&
      /current password/i.test(responseMessage);

    const isEligibleForRefresh =
      status === 401 &&
      Boolean(originalRequest) &&
      !originalRequest._retry &&
      !originalRequest._skipAuthRefresh &&
      !REFRESH_EXCLUDED_PATHS.has(relativePath) &&
      !isPublicEndpoint &&
      !isIncorrectCurrentPassword &&
      requestEpoch === currentEpoch &&
      Boolean(
        originalRequest._hadAccessToken || originalRequest._allowAuthRefresh
      );

    if (isEligibleForRefresh) {
      originalRequest._retry = true;

      try {
        const refreshed = await requestAuthRefresh(requestEpoch);
        const postRefreshEpoch = authBridge.getSessionEpoch?.() ?? 0;
        if (postRefreshEpoch !== requestEpoch) {
          return Promise.reject(createSessionInvalidatedError());
        }

        originalRequest.headers = originalRequest.headers || {};
        if (typeof originalRequest.headers.set === 'function') {
          originalRequest.headers.set(
            'Authorization',
            `Bearer ${refreshed.accessToken}`
          );
        } else {
          originalRequest.headers.Authorization = `Bearer ${refreshed.accessToken}`;
        }
        return apiClient.request(originalRequest);
      } catch (refreshError) {
        return Promise.reject(
          refreshError?.status !== undefined
            ? refreshError
            : normalizeAxiosError(refreshError)
        );
      }
    }

    return Promise.reject(normalizeAxiosError(error));
  }
);

export const getApiBaseUrl = () => API_BASE_URL;
