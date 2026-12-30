import { StrictMode, useEffect } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_STATUS, AuthProvider, useAuth } from '../context/AuthContext.jsx';
import { LanguageProvider } from '../context/LanguageContext.jsx';
import AdminResetPasswordPage from '../pages/admin/AdminResetPasswordPage.jsx';
import AppRoutes from '../routes/AppRoutes.jsx';
import { apiClient, resetAuthBridge } from '../services/api.js';
import { sanitizeAdminRedirectPath } from '../utils/authValidation.js';
import { LANGUAGE_STORAGE_KEY } from '../utils/localization.js';

function createDeferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function RouterLocationObserver({ onChange }) {
  const location = useLocation();
  onChange(`${location.pathname}${location.search}`);
  return null;
}

const MOCK_ADMIN = {
  id: '507f1f77bcf86cd799439011',
  fullName: 'Khadayta Super Admin',
  email: 'superadmin@mandal.org',
  isActive: true,
  onboardingStatus: 'completed',
  lastLoginAt: '2026-12-28T10:30:00.000Z',
  role: {
    id: '507f1f77bcf86cd799439012',
    name: 'super_admin',
    displayName: { en: 'Super Admin', gu: 'સુપર એડમિન' },
    permissions: ['dashboard:view', 'admins:manage', 'settings:read'],
  },
};

function makeAxiosError({ config, status, data, message = 'Request error' }) {
  const err = new Error(message);
  err.config = config;
  err.response = { status, data, headers: {}, config };
  return err;
}

describe('Phase 3B.2 Admin Authentication UI & Race Remediation Flows', () => {
  const defaultAdapter = apiClient.defaults.adapter;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    resetAuthBridge();
  });

  afterEach(() => {
    apiClient.defaults.adapter = defaultAdapter;
    resetAuthBridge();
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it('keeps access tokens strictly out of localStorage/sessionStorage and completes login -> /admin/account -> logout', async () => {
    let refreshCount = 0;
    let logoutCalled = false;

    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh') {
        refreshCount += 1;
        throw makeAxiosError({
          config,
          status: 401,
          data: { success: false, message: 'Refresh token is required.' },
        });
      }

      if (config.url === '/auth/login') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: {
              accessToken: 'secret-in-memory-access-token',
              admin: MOCK_ADMIN,
            },
          },
        };
      }

      if (config.url === '/auth/me') {
        expect(config.headers?.Authorization).toBe(
          'Bearer secret-in-memory-access-token'
        );
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: { admin: MOCK_ADMIN } },
        };
      }

      if (config.url === '/auth/logout') {
        logoutCalled = true;
        expect(config.headers?.['X-Requested-With']).toBe('XMLHttpRequest');
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true },
        };
      }

      if (config.url === '/dashboard/summary') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: { role: 'super_admin', metrics: {}, unavailableModules: [] },
          },
        };
      }

      if (config.url === '/enquiries') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: { enquiries: [] } },
        };
      }

      throw new Error(`Unexpected API call: ${config.url}`);
    };

    render(
      <MemoryRouter initialEntries={['/admin/login']}>
        <AppRoutes />
      </MemoryRouter>
    );

    const emailInput = await screen.findByLabelText(/Email Address/i);
    const passwordInput = screen.getByLabelText(/^Password \*/i);

    expect(
      screen.getByText('Please contact your Super Admin to request a password reset.')
    ).toBeInTheDocument();

    const toggleButton = screen.getByRole('button', { name: /Show password/i });
    expect(passwordInput).toHaveAttribute('type', 'password');
    fireEvent.click(toggleButton);
    expect(passwordInput).toHaveAttribute('type', 'text');
    fireEvent.click(screen.getByRole('button', { name: /Hide password/i }));
    expect(passwordInput).toHaveAttribute('type', 'password');

    fireEvent.change(emailInput, { target: { value: 'superadmin@mandal.org' } });
    fireEvent.change(passwordInput, { target: { value: 'MandalAdmin@2026' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Administrator Dashboard',
      })
    ).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('link', { name: 'My Account' })[0]);

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'My Account & Security',
      })
    ).toBeInTheDocument();

    expect(screen.getAllByText('Khadayta Super Admin').length).toBeGreaterThan(0);
    expect(screen.getByText('superadmin@mandal.org')).toBeInTheDocument();

    expect(JSON.stringify(window.localStorage)).not.toContain(
      'secret-in-memory-access-token'
    );
    expect(JSON.stringify(window.sessionStorage)).not.toContain(
      'secret-in-memory-access-token'
    );

    fireEvent.click(screen.getByRole('button', { name: 'Sign Out' }));

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Administrator Sign In',
      })
    ).toBeInTheDocument();
    expect(
      screen.getByText('You have been signed out of the Admin Portal.')
    ).toBeInTheDocument();
    expect(logoutCalled).toBe(true);
    expect(refreshCount).toBe(1);
  });

  it('handles 401, 403 deactivated, 403 pending onboarding, and 429 rate limits on login without leaking account existence', async () => {
    let scenario = 401;

    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh') {
        throw makeAxiosError({
          config,
          status: 401,
          data: { success: false, message: 'No cookie.' },
        });
      }
      if (config.url === '/auth/login') {
        if (scenario === 401) {
          throw makeAxiosError({
            config,
            status: 401,
            data: { success: false, message: 'Invalid email or password.' },
          });
        }
        if (scenario === 'deactivated') {
          throw makeAxiosError({
            config,
            status: 403,
            data: {
              success: false,
              message: 'Administrator account is deactivated.',
            },
          });
        }
        if (scenario === 'pending') {
          throw makeAxiosError({
            config,
            status: 403,
            data: {
              success: false,
              message:
                'Administrator onboarding is pending. Please complete password setup first.',
            },
          });
        }
        throw makeAxiosError({
          config,
          status: 429,
          data: { success: false, message: 'Too many login attempts.' },
        });
      }
      throw new Error(`Unexpected call: ${config.url}`);
    };

    render(
      <MemoryRouter initialEntries={['/admin/login']}>
        <AppRoutes />
      </MemoryRouter>
    );

    const emailInput = await screen.findByLabelText(/Email Address/i);
    const passwordInput = screen.getByLabelText(/^Password \*/i);
    const submitBtn = screen.getByRole('button', { name: 'Sign In' });

    fireEvent.change(emailInput, { target: { value: 'user@mandal.org' } });
    fireEvent.change(passwordInput, { target: { value: 'wrong-pass' } });
    fireEvent.click(submitBtn);
    expect(
      await screen.findByText('Invalid email or password.')
    ).toBeInTheDocument();

    scenario = 'deactivated';
    fireEvent.click(submitBtn);
    expect(
      await screen.findByText(
        'This administrator account is currently deactivated. Please contact your Super Admin.'
      )
    ).toBeInTheDocument();

    scenario = 'pending';
    fireEvent.click(submitBtn);
    expect(
      await screen.findByText(
        'Account onboarding is still pending. Please use your email setup link before signing in.'
      )
    ).toBeInTheDocument();

    scenario = 429;
    fireEvent.click(submitBtn);
    expect(
      await screen.findByText(
        'Too many attempts. Please wait 15 minutes before trying again.'
      )
    ).toBeInTheDocument();
  });

  it('initializes authenticated session via silent refresh cookie when visiting /admin/account or /admin/login directly', async () => {
    let refreshCount = 0;

    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh') {
        refreshCount += 1;
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: {
              accessToken: 'silent-refresh-jwt',
              admin: MOCK_ADMIN,
            },
          },
        };
      }
      if (config.url === '/auth/me') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: { admin: MOCK_ADMIN } },
        };
      }
      if (config.url === '/dashboard/summary') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: { role: 'super_admin', metrics: {}, unavailableModules: [] },
          },
        };
      }
      if (config.url === '/enquiries') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: { enquiries: [] } },
        };
      }
      throw new Error(`Unexpected call: ${config.url}`);
    };

    const { unmount } = render(
      <MemoryRouter initialEntries={['/admin/account']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'My Account & Security',
      })
    ).toBeInTheDocument();
    expect(refreshCount).toBe(1);

    unmount();

    let loginRedirectLoc = '';
    render(
      <MemoryRouter initialEntries={['/admin/login']}>
        <RouterLocationObserver
          onChange={(loc) => {
            loginRedirectLoc = loc;
          }}
        />
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Administrator Dashboard',
      })
    ).toBeInTheDocument();
    expect(loginRedirectLoc).toBe('/admin/dashboard');
    expect(refreshCount).toBe(2);
  });

  it('prevents an in-flight /auth/refresh triggered by a 401 from resurrecting state after logout', async () => {
    let refreshPhase = 'boot';
    let meCalls = 0;
    const midFlightRefreshDeferred = createDeferred();
    let seenProtectedAuthAfterLogout = null;

    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh') {
        if (refreshPhase === 'boot') {
          refreshPhase = 'retry';
          return {
            status: 200,
            statusText: 'OK',
            headers: {},
            config,
            data: {
              success: true,
              data: { accessToken: 'initial-jwt', admin: MOCK_ADMIN },
            },
          };
        }
        return midFlightRefreshDeferred.promise.then((sessionData) => ({
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: sessionData },
        }));
      }

      if (config.url === '/auth/me') {
        meCalls += 1;
        throw makeAxiosError({
          config,
          status: 401,
          data: { success: false, message: 'Access token expired.' },
        });
      }

      if (config.url === '/auth/logout') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true },
        };
      }

      if (config.url === '/admins') {
        seenProtectedAuthAfterLogout = config.headers?.Authorization || null;
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true },
        };
      }

      throw new Error(`Unexpected call: ${config.url}`);
    };

    render(
      <MemoryRouter initialEntries={['/admin/account']}>
        <AppRoutes />
      </MemoryRouter>
    );

    const signOutBtn = await screen.findByRole('button', { name: 'Sign Out' });
    await waitFor(() => {
      expect(meCalls).toBe(1);
    });

    fireEvent.click(signOutBtn);

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Administrator Sign In',
      })
    ).toBeInTheDocument();

    // Now resolve the stale in-flight refresh that began before logout
    midFlightRefreshDeferred.resolve({
      accessToken: 'zombie-refreshed-jwt',
      admin: MOCK_ADMIN,
    });

    // Give React/promises a microtask turn and assert session remains unauthenticated
    await Promise.resolve();
    await Promise.resolve();

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Administrator Sign In',
      })
    ).toBeInTheDocument();
    expect(meCalls).toBe(1);

    await apiClient.get('/admins');
    expect(seenProtectedAuthAfterLogout).toBeNull();
  });

  it('prevents an in-flight login() from authenticating after logout() and handles AuthProvider unmount safely', async () => {
    const loginDeferred = createDeferred();
    const observedStatuses = [];
    let observedAuthAfterActions = null;

    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/auth/login') {
        return loginDeferred.promise.then((sessionData) => ({
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: sessionData },
        }));
      }
      if (config.url === '/auth/logout') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true },
        };
      }
      if (config.url === '/auth/refresh') {
        return createDeferred().promise;
      }
      if (config.url === '/pages') {
        observedAuthAfterActions = config.headers?.Authorization || null;
        return { status: 200, statusText: 'OK', headers: {}, config, data: {} };
      }
      throw new Error(`Unexpected call: ${config.url}`);
    };

    let controls;
    function Harness() {
      const auth = useAuth();
      controls = auth;
      observedStatuses.push({ status: auth.status, hasAdmin: Boolean(auth.admin) });
      return <div data-testid="auth-status">{auth.status}</div>;
    }

    const { unmount } = render(
      <MemoryRouter initialEntries={['/admin/login']}>
        <LanguageProvider>
          <AuthProvider>
            <Harness />
          </AuthProvider>
        </LanguageProvider>
      </MemoryRouter>
    );

    let pendingLogin;
    let pendingLogout;
    await act(async () => {
      pendingLogin = controls.login({
        email: 'superadmin@mandal.org',
        password: 'MandalAdmin@2026',
      });
      pendingLogout = controls.logout();
      await pendingLogout;
      loginDeferred.resolve({
        accessToken: 'stale-login-jwt',
        admin: MOCK_ADMIN,
      });
      await pendingLogin;
    });

    await waitFor(() => {
      expect(screen.getByTestId('auth-status')).toHaveTextContent(
        AUTH_STATUS.UNAUTHENTICATED
      );
    });
    await apiClient.get('/pages');
    expect(observedAuthAfterActions).toBeNull();

    // Start silent initialization then unmount AuthProvider before it resolves
    let pendingInit;
    act(() => {
      pendingInit = controls.ensureSessionInitialized();
    });
    unmount();
    await expect(pendingInit).resolves.toBe(false);
    expect(observedStatuses[observedStatuses.length - 1].hasAdmin).toBe(false);
  });

  it('clears local session without claiming server revocation if logout request fails over network', async () => {
    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: { accessToken: 'active-token', admin: MOCK_ADMIN },
          },
        };
      }
      if (config.url === '/auth/me') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: { admin: MOCK_ADMIN } },
        };
      }
      if (config.url === '/auth/logout') {
        throw new Error('Network Error');
      }
      throw new Error(`Unexpected call: ${config.url}`);
    };

    render(
      <MemoryRouter initialEntries={['/admin/account']}>
        <AppRoutes />
      </MemoryRouter>
    );

    const signOutBtn = await screen.findByRole('button', { name: 'Sign Out' });
    fireEvent.click(signOutBtn);

    expect(
      await screen.findByText(
        'Your browser session was cleared, though the server could not be reached to confirm token revocation.'
      )
    ).toBeInTheDocument();
  });

  it('handles reset-password links, malformed/expired tokens, client-side navigation between links, and URL token scrubbing', async () => {
    const tokenA = 'a'.repeat(64);
    const tokenB = 'b'.repeat(64);
    const submittedCalls = [];
    let latestLocation = '';
    let serverScenario = 'expired';

    apiClient.defaults.adapter = async (config) => {
      if (
        config.url === '/auth/reset-password' ||
        config.url === '/auth/setup-password'
      ) {
        submittedCalls.push({
          url: config.url,
          body: JSON.parse(config.data),
        });
        if (serverScenario === 'expired') {
          throw makeAxiosError({
            config,
            status: 400,
            data: {
              success: false,
              message:
                'Password reset token is invalid, expired, or already used.',
            },
          });
        }
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: { admin: MOCK_ADMIN } },
        };
      }
      throw new Error(`Unexpected call: ${config.url}`);
    };

    // Navigate via Link helper to test same-mount client navigation between links
    const routerControl = { goTo: null };
    function NavHelper() {
      const location = useLocation();
      latestLocation = `${location.pathname}${location.search}`;
      return null;
    }

    const { unmount } = render(
      <MemoryRouter initialEntries={[`/admin/reset-password?token=${tokenA}`]}>
        <NavHelper />
        <AppRoutes />
      </MemoryRouter>
    );
    void routerControl;

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Reset Administrator Password',
      })
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(latestLocation).toBe('/admin/reset-password');
    });

    const newPwd = screen.getByLabelText(/^New Password \*/i);
    const confirmPwd = screen.getByLabelText(/^Confirm New Password \*/i);
    const submitBtn = screen.getByRole('button', { name: 'Reset Password' });

    fireEvent.change(newPwd, { target: { value: 'short' } });
    fireEvent.change(confirmPwd, { target: { value: 'short' } });
    fireEvent.click(submitBtn);
    expect(
      await screen.findByText('Password must be at least 10 characters long.')
    ).toBeInTheDocument();

    // Server rejects expired token cleanly
    fireEvent.change(newPwd, { target: { value: 'StrongMandal@2026' } });
    fireEvent.change(confirmPwd, { target: { value: 'StrongMandal@2026' } });
    fireEvent.click(submitBtn);
    expect(
      await screen.findByText(
        'Password reset token is invalid, expired, or already used.'
      )
    ).toBeInTheDocument();

    // Valid token succeeds
    serverScenario = 'ok';
    fireEvent.click(submitBtn);
    expect(
      await screen.findByText('Password Reset Complete')
    ).toBeInTheDocument();
    expect(submittedCalls[submittedCalls.length - 1]).toEqual({
      url: '/auth/reset-password',
      body: { token: tokenA, newPassword: 'StrongMandal@2026' },
    });

    unmount();

    // Verify malformed short token and missing token fail safely
    const { unmount: unmountShort } = render(
      <MemoryRouter initialEntries={['/admin/reset-password?token=too-short']}>
        <RouterLocationObserver
          onChange={(loc) => {
            latestLocation = loc;
          }}
        />
        <AppRoutes />
      </MemoryRouter>
    );
    expect(
      await screen.findByText('Invalid or Incomplete Link')
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(latestLocation).toBe('/admin/reset-password');
    });
    unmountShort();

    render(
      <MemoryRouter
        initialEntries={[`/admin/reset-password?token=${tokenB}&mode=setup`]}
      >
        <RouterLocationObserver
          onChange={(loc) => {
            latestLocation = loc;
          }}
        />
        <AppRoutes />
      </MemoryRouter>
    );
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Complete Account Password Setup',
      })
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(latestLocation).toBe('/admin/reset-password?mode=setup');
    });

    fireEvent.change(screen.getByLabelText(/^New Password \*/i), {
      target: { value: 'SetupMandal#2026' },
    });
    fireEvent.change(screen.getByLabelText(/^Confirm New Password \*/i), {
      target: { value: 'SetupMandal#2026' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Complete Password Setup' })
    );
    expect(
      await screen.findByText('Onboarding Setup Complete')
    ).toBeInTheDocument();
    expect(submittedCalls[submittedCalls.length - 1]).toEqual({
      url: '/auth/setup-password',
      body: { token: tokenB, newPassword: 'SetupMandal#2026' },
    });
    expect(screen.getByRole('link', { name: 'Proceed to Sign In' })).toHaveAttribute(
      'href',
      '/admin/login'
    );
  });

  it('updates token and clears stale inputs when navigating client-side from one reset link to another', async () => {
    const tokenOne = 'c'.repeat(64);
    const tokenTwo = 'd'.repeat(64);
    const capturedSubmissions = [];
    let latestLocation = '';

    apiClient.defaults.adapter = async (config) => {
      capturedSubmissions.push({
        url: config.url,
        body: JSON.parse(config.data),
      });
      return {
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
        data: { success: true, data: { admin: MOCK_ADMIN } },
      };
    };

    const { Link } = await import('react-router-dom');
    const { AdminAuthShell } = await import('../components/admin/AdminAuthShell.jsx');
    void AdminAuthShell;

    const { Route, Routes } = await import('react-router-dom');
    const AdminResetPasswordPage = (
      await import('../pages/admin/AdminResetPasswordPage.jsx')
    ).default;

    render(
      <MemoryRouter initialEntries={[`/admin/reset-password?token=${tokenOne}`]}>
        <LanguageProvider>
          <RouterLocationObserver
            onChange={(loc) => {
              latestLocation = loc;
            }}
          />
          <Link to={`/admin/reset-password?token=${tokenTwo}&mode=setup`}>
            Open Second Setup Link
          </Link>
          <Routes>
            <Route
              path="/admin/reset-password"
              element={<AdminResetPasswordPage />}
            />
          </Routes>
        </LanguageProvider>
      </MemoryRouter>
    );

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Reset Administrator Password',
      })
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/^New Password \*/i), {
      target: { value: 'TempPass!2026' },
    });

    fireEvent.click(screen.getByRole('link', { name: 'Open Second Setup Link' }));

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Complete Account Password Setup',
      })
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/^New Password \*/i)).toHaveValue('');
    await waitFor(() => {
      expect(latestLocation).toBe('/admin/reset-password?mode=setup');
    });

    fireEvent.change(screen.getByLabelText(/^New Password \*/i), {
      target: { value: 'SecondLink@2026' },
    });
    fireEvent.change(screen.getByLabelText(/^Confirm New Password \*/i), {
      target: { value: 'SecondLink@2026' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Complete Password Setup' })
    );

    expect(
      await screen.findByText('Onboarding Setup Complete')
    ).toBeInTheDocument();
    expect(capturedSubmissions).toEqual([
      {
        url: '/auth/setup-password',
        body: { token: tokenTwo, newPassword: 'SecondLink@2026' },
      },
    ]);
  });

  it('clears session on change-password and does not reuse the old access token afterwards', async () => {
    let changeCalled = false;
    let seenAuthAfterPasswordChange = 'NOT_CALLED';
    let refreshAfterChangeCalled = false;

    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh') {
        if (!changeCalled) {
          return {
            status: 200,
            statusText: 'OK',
            headers: {},
            config,
            data: {
              success: true,
              data: { accessToken: 'old-session-jwt', admin: MOCK_ADMIN },
            },
          };
        }
        refreshAfterChangeCalled = true;
        throw makeAxiosError({
          config,
          status: 401,
          data: { success: false, message: 'No cookie' },
        });
      }
      if (config.url === '/auth/me') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: { admin: MOCK_ADMIN } },
        };
      }
      if (config.url === '/auth/change-password') {
        changeCalled = true;
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, message: 'Password updated.' },
        };
      }
      if (config.url === '/pages') {
        seenAuthAfterPasswordChange = config.headers?.Authorization || null;
        return { status: 200, statusText: 'OK', headers: {}, config, data: {} };
      }
      throw new Error(`Unexpected call: ${config.url}`);
    };

    render(
      <MemoryRouter initialEntries={['/admin/account']}>
        <AppRoutes />
      </MemoryRouter>
    );

    const currentInput = await screen.findByLabelText(/^Current Password \*/i);
    const newInput = screen.getByLabelText(/^New Password \*/i);
    const confirmInput = screen.getByLabelText(/^Confirm New Password \*/i);

    fireEvent.change(currentInput, { target: { value: 'OldPass@2026' } });
    fireEvent.change(newInput, { target: { value: 'NewStrong@2026' } });
    fireEvent.change(confirmInput, { target: { value: 'NewStrong@2026' } });
    fireEvent.click(screen.getByRole('button', { name: 'Update Password' }));

    expect(
      await screen.findByText(
        'Your password was updated successfully. For your security, please sign in again with your new password.'
      )
    ).toBeInTheDocument();
    expect(changeCalled).toBe(true);

    await apiClient.get('/pages');
    expect(seenAuthAfterPasswordChange).toBeNull();
    expect(refreshAfterChangeCalled).toBe(false);
  });

  it('rejects external ?redirect= targets during login navigation and preserves /admin/* URLs on Gujarati switching', async () => {
    let refreshCalls = 0;
    let finalLocation = '';

    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh') {
        refreshCalls += 1;
        throw makeAxiosError({
          config,
          status: 401,
          data: { success: false, message: 'No cookie' },
        });
      }
      if (config.url === '/auth/login') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: { accessToken: 'safe-redirect-jwt', admin: MOCK_ADMIN },
          },
        };
      }
      if (config.url === '/auth/me') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: { admin: MOCK_ADMIN } },
        };
      }
      return { status: 200, statusText: 'OK', headers: {}, config, data: {} };
    };

    const { unmount } = render(
      <MemoryRouter initialEntries={['/en/about']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole('heading', { level: 1, name: 'About Us' })
    ).toBeInTheDocument();
    expect(refreshCalls).toBe(0);
    unmount();

    render(
      <MemoryRouter
        initialEntries={['/admin/login?redirect=https://evil.example/phish']}
      >
        <RouterLocationObserver
          onChange={(loc) => {
            finalLocation = loc;
          }}
        />
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Administrator Sign In',
      })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'ગુજરાતી' }));
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'વહીવટકર્તા સાઇન ઇન',
      })
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('gu');
      expect(document.documentElement.lang).toBe('gu');
      expect(finalLocation).toBe('/admin/login?redirect=https://evil.example/phish');
    });

    fireEvent.click(screen.getByRole('button', { name: 'EN' }));
    fireEvent.change(screen.getByLabelText(/Email Address/i), {
      target: { value: 'superadmin@mandal.org' },
    });
    fireEvent.change(screen.getByLabelText(/^Password \*/i), {
      target: { value: 'MandalAdmin@2026' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Administrator Dashboard',
      })
    ).toBeInTheDocument();
    expect(finalLocation).toBe('/admin/dashboard');
  });

  it('prevents duplicate login submissions while request is in flight', async () => {
    let loginCalls = 0;
    const loginDeferred = createDeferred();

    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh') {
        throw makeAxiosError({
          config,
          status: 401,
          data: { success: false, message: 'No cookie' },
        });
      }
      if (config.url === '/auth/login') {
        loginCalls += 1;
        return loginDeferred.promise.then((sessionData) => ({
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: sessionData },
        }));
      }
      if (config.url === '/auth/me') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: { admin: MOCK_ADMIN } },
        };
      }
      if (config.url === '/dashboard/summary') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: { role: 'super_admin', metrics: {}, unavailableModules: [] },
          },
        };
      }
      if (config.url === '/enquiries') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: { enquiries: [] } },
        };
      }
      throw new Error(`Unexpected call: ${config.url}`);
    };

    render(
      <MemoryRouter initialEntries={['/admin/login']}>
        <AppRoutes />
      </MemoryRouter>
    );

    const emailInput = await screen.findByLabelText(/Email Address/i);
    const passwordInput = screen.getByLabelText(/^Password \*/i);
    const submitBtn = screen.getByRole('button', { name: 'Sign In' });

    fireEvent.change(emailInput, { target: { value: 'superadmin@mandal.org' } });
    fireEvent.change(passwordInput, { target: { value: 'MandalAdmin@2026' } });

    fireEvent.click(submitBtn);
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(loginCalls).toBe(1);
    });

    loginDeferred.resolve({
      accessToken: 'jwt-once',
      admin: MOCK_ADMIN,
    });

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Administrator Dashboard',
      })
    ).toBeInTheDocument();
    expect(loginCalls).toBe(1);
  });

  it('handles setup -> reset client-side navigation by capturing the new reset token/mode, clearing old state, and scrubbing the URL', async () => {
    const setupToken = 'e'.repeat(64);
    const resetToken = 'f'.repeat(64);
    const capturedSubmissions = [];
    let latestLocation = '';

    apiClient.defaults.adapter = async (config) => {
      capturedSubmissions.push({
        url: config.url,
        body: JSON.parse(config.data),
      });
      return {
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
        data: { success: true, message: 'Password reset complete.' },
      };
    };

    render(
      <MemoryRouter
        initialEntries={[`/admin/reset-password?token=${setupToken}&mode=setup`]}
      >
        <LanguageProvider>
          <RouterLocationObserver
            onChange={(loc) => {
              latestLocation = loc;
            }}
          />
          <Link to={`/admin/reset-password?token=${resetToken}`}>
            Switch To Standard Reset Link
          </Link>
          <Routes>
            <Route
              path="/admin/reset-password"
              element={<AdminResetPasswordPage />}
            />
          </Routes>
        </LanguageProvider>
      </MemoryRouter>
    );

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Complete Account Password Setup',
      })
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/^New Password \*/i), {
      target: { value: 'short' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Complete Password Setup' })
    );
    expect(
      await screen.findByText('Password must be at least 10 characters long.')
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('link', { name: 'Switch To Standard Reset Link' })
    );

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Reset Administrator Password',
      })
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/^New Password \*/i)).toHaveValue('');
    expect(
      screen.queryByText('Password must be at least 10 characters long.')
    ).not.toBeInTheDocument();
    await waitFor(() => {
      expect(latestLocation).toBe('/admin/reset-password');
    });

    fireEvent.change(screen.getByLabelText(/^New Password \*/i), {
      target: { value: 'ResetFlow@2026' },
    });
    fireEvent.change(screen.getByLabelText(/^Confirm New Password \*/i), {
      target: { value: 'ResetFlow@2026' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Reset Password' }));

    expect(
      await screen.findByText('Password Reset Complete')
    ).toBeInTheDocument();
    expect(capturedSubmissions).toEqual([
      {
        url: '/auth/reset-password',
        body: { token: resetToken, newPassword: 'ResetFlow@2026' },
      },
    ]);
  });

  it('handles React StrictMode mount -> cleanup -> remount with a single rotating refresh call and suppresses stale unmount updates', async () => {
    let activeCookie = 'refresh-v1';
    let refreshCalls = 0;
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh') {
        refreshCalls += 1;
        if (activeCookie !== 'refresh-v1') {
          throw makeAxiosError({
            config,
            status: 401,
            data: {
              success: false,
              message: 'Refresh token reuse detected. Session has been revoked.',
            },
          });
        }
        activeCookie = 'refresh-v2';
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: { accessToken: 'strictmode-jwt-v2', admin: MOCK_ADMIN },
          },
        };
      }
      if (config.url === '/auth/me') {
        expect(config.headers?.Authorization).toBe('Bearer strictmode-jwt-v2');
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: { admin: MOCK_ADMIN } },
        };
      }
      throw new Error(`Unexpected call: ${config.url}`);
    };

    const { unmount } = render(
      <StrictMode>
        <MemoryRouter initialEntries={['/admin/account']}>
          <AppRoutes />
        </MemoryRouter>
      </StrictMode>
    );

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'My Account & Security',
      })
    ).toBeInTheDocument();
    expect(refreshCalls).toBe(1);
    expect(consoleErrorSpy).not.toHaveBeenCalled();

    unmount();
    resetAuthBridge();

    // Separate true unmount during in-flight refresh (never remounted)
    const inFlightRefresh = createDeferred();
    let seenAuthAfterTrueUnmount = null;

    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh') {
        return inFlightRefresh.promise.then((data) => ({
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data },
        }));
      }
      if (config.url === '/pages') {
        seenAuthAfterTrueUnmount = config.headers?.Authorization || null;
        return { status: 200, statusText: 'OK', headers: {}, config, data: {} };
      }
      throw new Error(`Unexpected call: ${config.url}`);
    };

    let initPromise;
    function UnmountHarness() {
      const { ensureSessionInitialized } = useAuth();
      useEffect(() => {
        initPromise = ensureSessionInitialized();
      }, [ensureSessionInitialized]);
      return null;
    }

    const { unmount: unmountInFlight } = render(
      <MemoryRouter initialEntries={['/admin/account']}>
        <LanguageProvider>
          <AuthProvider>
            <UnmountHarness />
          </AuthProvider>
        </LanguageProvider>
      </MemoryRouter>
    );

    unmountInFlight();
    inFlightRefresh.resolve({
      accessToken: 'stale-post-unmount-jwt',
      admin: MOCK_ADMIN,
    });

    await expect(initPromise).resolves.toBe(false);
    await apiClient.get('/pages');
    expect(seenAuthAfterTrueUnmount).toBeNull();
    expect(consoleErrorSpy).not.toHaveBeenCalled();

    consoleErrorSpy.mockRestore();
  });

  it('rejects external, protocol-relative, and non-admin redirect targets via sanitizeAdminRedirectPath', () => {
    expect(sanitizeAdminRedirectPath('/admin/account')).toBe('/admin/account');
    expect(sanitizeAdminRedirectPath('/admin/pages?status=draft')).toBe(
      '/admin/pages?status=draft'
    );
    expect(sanitizeAdminRedirectPath('https://evil.example/phish')).toBe(
      '/admin/dashboard'
    );
    expect(sanitizeAdminRedirectPath('//evil.example')).toBe('/admin/dashboard');
    expect(sanitizeAdminRedirectPath('/en/about')).toBe('/admin/dashboard');
    expect(sanitizeAdminRedirectPath('/admin/login')).toBe('/admin/dashboard');
    expect(sanitizeAdminRedirectPath('/admin/reset-password')).toBe(
      '/admin/dashboard'
    );
    expect(sanitizeAdminRedirectPath('javascript:alert(1)')).toBe(
      '/admin/dashboard'
    );
  });
});
