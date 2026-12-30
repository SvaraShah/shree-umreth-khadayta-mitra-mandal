import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { registerAuthBridge } from '../services/api.js';
import {
  loginAdmin,
  logoutAdmin,
  refreshAdminSession,
} from '../services/authService.js';

const AuthContext = createContext(null);

let providerEpochSeed = 0;

export const AUTH_STATUS = Object.freeze({
  INITIALIZING: 'initializing',
  AUTHENTICATED: 'authenticated',
  UNAUTHENTICATED: 'unauthenticated',
});

/**
 * Manages administrator session lifecycle with strict in-memory access token storage
 * and epoch-validated async boundaries across login, refresh, logout, StrictMode remounts, and unmount.
 */
export function AuthProvider({ children }) {
  const [status, setStatus] = useState(AUTH_STATUS.INITIALIZING);
  const [admin, setAdmin] = useState(null);
  const [sessionNotice, setSessionNotice] = useState(null);
  const [initialEpoch] = useState(() => {
    providerEpochSeed += 1;
    return providerEpochSeed * 10000;
  });

  const isMountedRef = useRef(false);
  const accessTokenRef = useRef(null);
  const hasAttemptedInitRef = useRef(false);
  const initPromiseRef = useRef(null);
  const sessionEpochRef = useRef(initialEpoch);

  const applyAuthenticatedSession = useCallback((sessionData, epoch = null) => {
    if (!isMountedRef.current) {
      return false;
    }

    if (epoch !== null && epoch !== sessionEpochRef.current) {
      return false;
    }

    if (sessionData?.accessToken && sessionData?.admin) {
      accessTokenRef.current = sessionData.accessToken;
      setAdmin(sessionData.admin);
      setSessionNotice(null);
      setStatus(AUTH_STATUS.AUTHENTICATED);
      return true;
    }

    return false;
  }, []);

  const clearSession = useCallback((noticeType = null) => {
    sessionEpochRef.current += 1;
    accessTokenRef.current = null;

    if (!isMountedRef.current) {
      return;
    }

    setAdmin(null);
    if (noticeType) {
      setSessionNotice(noticeType);
    }
    setStatus(AUTH_STATUS.UNAUTHENTICATED);
  }, []);

  const clearSessionNotice = useCallback(() => {
    if (!isMountedRef.current) return;
    setSessionNotice(null);
  }, []);

  useEffect(() => {
    isMountedRef.current = true;

    const unregister = registerAuthBridge({
      getAccessToken: () => accessTokenRef.current,
      getSessionEpoch: () => sessionEpochRef.current,
      onSessionRefreshed: (sessionData, refreshedEpoch = null) => {
        applyAuthenticatedSession(sessionData, refreshedEpoch);
      },
      onSessionCleared: (clearedEpoch = null) => {
        if (clearedEpoch !== null && clearedEpoch !== sessionEpochRef.current) {
          return;
        }
        clearSession(initPromiseRef.current ? null : 'sessionExpired');
      },
    });

    return () => {
      isMountedRef.current = false;
      accessTokenRef.current = null;
      unregister();
    };
  }, [applyAuthenticatedSession, clearSession]);

  const login = useCallback(
    async ({ email, password }) => {
      const requestEpoch = sessionEpochRef.current;
      const result = await loginAdmin({ email, password });
      const sessionData = result?.data;

      if (!sessionData?.accessToken || !sessionData?.admin) {
        throw new Error('Authentication response was incomplete.');
      }

      if (isMountedRef.current && requestEpoch === sessionEpochRef.current) {
        hasAttemptedInitRef.current = true;
        applyAuthenticatedSession(sessionData, requestEpoch);
      }

      return sessionData.admin;
    },
    [applyAuthenticatedSession]
  );

  const refreshSession = useCallback(async () => {
    const requestEpoch = sessionEpochRef.current;
    try {
      const sessionData = await refreshAdminSession(requestEpoch);
      applyAuthenticatedSession(sessionData, requestEpoch);
      return sessionData;
    } catch (error) {
      if (isMountedRef.current && requestEpoch === sessionEpochRef.current) {
        clearSession();
      }
      throw error;
    }
  }, [applyAuthenticatedSession, clearSession]);

  const ensureSessionInitialized = useCallback(async () => {
    if (accessTokenRef.current && admin) {
      return true;
    }

    if (hasAttemptedInitRef.current) {
      return false;
    }

    if (!initPromiseRef.current) {
      const requestEpoch = sessionEpochRef.current;
      if (isMountedRef.current) {
        setStatus(AUTH_STATUS.INITIALIZING);
      }

      let currentPromise;
      currentPromise = refreshAdminSession(requestEpoch)
        .then((sessionData) => {
          if (isMountedRef.current && requestEpoch === sessionEpochRef.current) {
            hasAttemptedInitRef.current = true;
            return applyAuthenticatedSession(sessionData, requestEpoch);
          }
          return false;
        })
        .catch(() => {
          if (isMountedRef.current && requestEpoch === sessionEpochRef.current) {
            hasAttemptedInitRef.current = true;
            clearSession();
          }
          return false;
        })
        .finally(() => {
          if (initPromiseRef.current === currentPromise) {
            initPromiseRef.current = null;
          }
        });

      initPromiseRef.current = currentPromise;
    }

    return initPromiseRef.current;
  }, [admin, applyAuthenticatedSession, clearSession]);

  const logout = useCallback(async () => {
    hasAttemptedInitRef.current = true;
    sessionEpochRef.current += 1;
    accessTokenRef.current = null;
    initPromiseRef.current = null;

    try {
      await logoutAdmin();
      clearSession('loggedOut');
      return { serverRevoked: true };
    } catch (error) {
      clearSession('logoutNetworkWarning');
      return {
        serverRevoked: false,
        error,
      };
    }
  }, [clearSession]);

  const updateAdminState = useCallback(
    (nextAdmin) => {
      if (!isMountedRef.current) return;
      if (!nextAdmin) {
        clearSession();
        return;
      }
      setAdmin((prev) =>
        typeof nextAdmin === 'function' ? nextAdmin(prev) : nextAdmin
      );
    },
    [clearSession]
  );

  const permissions = useMemo(() => {
    const raw = admin?.role?.permissions;
    return Array.isArray(raw) ? raw : [];
  }, [admin]);

  const permissionsSet = useMemo(() => new Set(permissions), [permissions]);

  const hasPermission = useCallback(
    (permission) => {
      if (!permission) return true;
      return permissionsSet.has(permission);
    },
    [permissionsSet]
  );

  const value = useMemo(
    () => ({
      status,
      admin,
      permissions,
      sessionNotice,
      login,
      logout,
      refreshSession,
      ensureSessionInitialized,
      updateAdminState,
      clearSession,
      clearSessionNotice,
      hasPermission,
    }),
    [
      admin,
      clearSession,
      clearSessionNotice,
      ensureSessionInitialized,
      hasPermission,
      login,
      logout,
      permissions,
      refreshSession,
      sessionNotice,
      status,
      updateAdminState,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
