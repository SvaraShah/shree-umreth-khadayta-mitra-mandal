import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ADMIN_PERMISSIONS } from '../constants/rbac.js';
import AppRoutes from '../routes/AppRoutes.jsx';
import { apiClient, resetAuthBridge } from '../services/api.js';

function createDeferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function makeAxiosError({ config, status, data, message = 'Request failed' }) {
  const err = new Error(message);
  err.config = config;
  err.response = { status, data, headers: {}, config };
  return err;
}

function LocationTracker({ onChange }) {
  const location = useLocation();
  onChange(`${location.pathname}${location.search}`);
  return null;
}

const ADMINS = {
  super_admin: {
    id: '507f1f77bcf86cd799439011',
    fullName: 'Khadayta Super Admin',
    email: 'super@mandal.org',
    isActive: true,
    onboardingStatus: 'completed',
    lastLoginAt: '2026-12-29T10:15:00.000Z',
    role: {
      id: 'role-super',
      name: 'super_admin',
      displayName: { en: 'Super Admin', gu: 'સુપર એડમિન' },
      permissions: [
        ADMIN_PERMISSIONS.DASHBOARD_VIEW,
        ADMIN_PERMISSIONS.SETTINGS_READ,
        ADMIN_PERMISSIONS.SETTINGS_MANAGE,
        ADMIN_PERMISSIONS.PAGES_READ,
        ADMIN_PERMISSIONS.PAGES_MANAGE,
        ADMIN_PERMISSIONS.ENQUIRIES_READ,
        ADMIN_PERMISSIONS.ENQUIRIES_MANAGE,
        ADMIN_PERMISSIONS.ADMINS_MANAGE,
        ADMIN_PERMISSIONS.ROLES_READ,
        ADMIN_PERMISSIONS.ACTIVITY_READ,
      ],
    },
  },
  content_admin: {
    id: '507f1f77bcf86cd799439012',
    fullName: 'Khadayta Content Admin',
    email: 'content@mandal.org',
    isActive: true,
    onboardingStatus: 'completed',
    lastLoginAt: '2026-12-29T09:00:00.000Z',
    role: {
      id: 'role-content',
      name: 'content_admin',
      displayName: { en: 'Content Admin', gu: 'કન્ટેન્ટ એડમિન' },
      permissions: [
        ADMIN_PERMISSIONS.DASHBOARD_VIEW,
        ADMIN_PERMISSIONS.PAGES_READ,
        ADMIN_PERMISSIONS.PAGES_MANAGE,
        ADMIN_PERMISSIONS.ENQUIRIES_READ,
        ADMIN_PERMISSIONS.ENQUIRIES_MANAGE,
      ],
    },
  },
  events_gallery_admin: {
    id: '507f1f77bcf86cd799439013',
    fullName: 'Khadayta Events Admin',
    email: 'events@mandal.org',
    isActive: true,
    onboardingStatus: 'completed',
    lastLoginAt: null,
    role: {
      id: 'role-events',
      name: 'events_gallery_admin',
      displayName: {
        en: 'Events & Gallery Admin',
        gu: 'કાર્યક્રમ અને ગેલેરી એડમિન',
      },
      permissions: [ADMIN_PERMISSIONS.DASHBOARD_VIEW],
    },
  },
};

const SUPER_SUMMARY_DATA = {
  role: 'super_admin',
  metrics: {
    admins: {
      total: 4,
      active: 3,
      inactive: 1,
      pendingOnboarding: 1,
      byRole: {
        super_admin: 1,
        content_admin: 2,
        events_gallery_admin: 1,
      },
    },
    roles: { total: 3 },
    activityLogs: { total: 28 },
    pages: {
      total: 5,
      published: 2,
      draft: 1,
      unpublished: 1,
      archived: 1,
    },
    enquiries: {
      total: 10,
      pending: 5,
      byStatus: {
        new: 3,
        in_review: 2,
        resolved: 4,
        archived: 1,
      },
      unassigned: 2,
    },
    settings: {
      initialized: true,
      version: 4,
      lastUpdatedAt: '2026-12-28T11:30:00.000Z',
    },
  },
  recentActivities: [
    {
      id: 'act-1',
      actor: ADMINS.super_admin.id,
      actorEmail: 'super@mandal.org',
      actorRole: 'super_admin',
      action: 'settings.update',
      resourceType: 'setting',
      resourceId: 'site_settings',
      summary: 'Updated verified website settings contact info',
      metadata: {},
      ipAddress: '127.0.0.1',
      createdAt: '2026-12-29T08:00:00.000Z',
    },
  ],
  unavailableModules: [
    { key: 'presidents', label: 'Our Presidents', plannedIn: 'Phase 4' },
    { key: 'committee', label: 'Current Committee', plannedIn: 'Phase 4' },
    { key: 'gallery', label: 'Photo Gallery', plannedIn: 'Phase 5' },
    { key: 'events', label: 'Events', plannedIn: 'Phase 6' },
    { key: 'announcements', label: 'Announcements', plannedIn: 'Phase 6' },
  ],
};

const SAMPLE_ENQUIRIES = [
  {
    id: 'enq-507f1f77bcf86cd799439001',
    fullName: 'Rameshbhai Patel',
    email: 'ramesh@example.org',
    phone: '+91 9876543210',
    subject: 'Community Hall Booking Question',
    message: 'PRIVATE_FULL_MESSAGE_MUST_NOT_APPEAR_ON_DASHBOARD',
    status: 'new',
    adminNotes: 'PRIVATE_ADMIN_NOTE_MUST_NOT_APPEAR_ON_DASHBOARD',
    handledBy: null,
    version: 0,
    createdAt: '2026-12-29T07:30:00.000Z',
    updatedAt: '2026-12-29T07:30:00.000Z',
  },
  {
    id: 'enq-507f1f77bcf86cd799439002',
    fullName: 'Meenaben Shah',
    email: 'meena@example.org',
    phone: '',
    subject: 'Annual Gathering Dates',
    message: 'Another private message',
    status: 'in_review',
    adminNotes: 'Internal review note',
    handledBy: null,
    version: 1,
    createdAt: '2026-12-28T15:00:00.000Z',
    updatedAt: '2026-12-28T16:00:00.000Z',
  },
];

describe('Phase 3B.4 AdminDashboardPage', () => {
  const defaultAdapter = apiClient.defaults.adapter;

  beforeEach(() => {
    window.localStorage.clear();
    resetAuthBridge();
  });

  afterEach(() => {
    apiClient.defaults.adapter = defaultAdapter;
    resetAuthBridge();
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it('renders full authorized metrics, status bars, recent enquiries, recent activities, and quick actions for Super Admin without leaking private enquiry/setting text', async () => {
    let enquiriesRequestParams = null;

    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: { accessToken: 'jwt-super', admin: ADMINS.super_admin },
          },
        };
      }
      if (config.url === '/dashboard/summary') {
        expect(config.headers?.Authorization).toBe('Bearer jwt-super');
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: SUPER_SUMMARY_DATA },
        };
      }
      if (config.url === '/enquiries') {
        expect(config.headers?.Authorization).toBe('Bearer jwt-super');
        enquiriesRequestParams = config.params;
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: { enquiries: SAMPLE_ENQUIRIES } },
        };
      }
      throw new Error(`Unexpected API call: ${config.url}`);
    };

    render(
      <MemoryRouter initialEntries={['/admin/dashboard']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole(
        'heading',
        {
          level: 1,
          name: 'Administrator Dashboard',
        },
        { timeout: 4000 }
      )
    ).toBeInTheDocument();

    expect(screen.getByText(/Welcome back,/i)).toBeInTheDocument();
    expect(screen.getAllByText('Khadayta Super Admin').length).toBeGreaterThan(0);

    await waitFor(() => {
      expect(enquiriesRequestParams).toEqual({
        page: 1,
        limit: 5,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      });
    });

    // Metric cards populated from backend
    expect(screen.getByText('CMS Pages')).toBeInTheDocument();
    expect(screen.getByText('Contact Enquiries')).toBeInTheDocument();
    expect(screen.getByText('Administrators & Roles')).toBeInTheDocument();
    expect(screen.getByText('v4')).toBeInTheDocument();
    expect(screen.getByText('Audit Trail')).toBeInTheDocument();
    expect(screen.getByText('28')).toBeInTheDocument();

    // Enquiry breakdown proportional bars
    const summarySection = screen.getByRole('region', {
      name: 'Enquiry Status Distribution',
    });
    expect(
      within(summarySection).getByRole('progressbar', { name: 'New' })
    ).toHaveAttribute('aria-valuenow', '3');
    expect(
      within(summarySection).getByRole('progressbar', { name: 'In Review' })
    ).toHaveAttribute('aria-valuenow', '2');
    expect(
      within(summarySection).getByRole('progressbar', { name: 'Resolved' })
    ).toHaveAttribute('aria-valuenow', '4');
    expect(
      within(summarySection).getByRole('progressbar', { name: 'Archived' })
    ).toHaveAttribute('aria-valuenow', '1');

    // Recent enquiries & navigation href
    const recentEnquiriesSection = screen.getByRole('region', {
      name: 'Recent Enquiries',
    });
    const enquiryLink = within(recentEnquiriesSection).getByRole('link', {
      name: /Community Hall Booking Question/i,
    });
    expect(enquiryLink).toHaveAttribute(
      'href',
      '/admin/enquiries/enq-507f1f77bcf86cd799439001'
    );
    expect(within(recentEnquiriesSection).getByText('Rameshbhai Patel')).toBeInTheDocument();

    // Private full message and adminNotes must NEVER render on dashboard
    expect(
      screen.queryByText(/PRIVATE_FULL_MESSAGE_MUST_NOT_APPEAR_ON_DASHBOARD/)
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/PRIVATE_ADMIN_NOTE_MUST_NOT_APPEAR_ON_DASHBOARD/)
    ).not.toBeInTheDocument();

    // Recent activity
    const activitySection = screen.getByRole('region', {
      name: 'Recent Administrative Activity',
    });
    expect(
      within(activitySection).getByText(
        'Updated verified website settings contact info'
      )
    ).toBeInTheDocument();
    expect(within(activitySection).getByText('settings.update')).toBeInTheDocument();

    // Quick actions & upcoming modules
    const quickActions = screen.getByRole('region', { name: 'Quick Actions' });
    expect(
      within(quickActions).getByRole('link', { name: /Manage Pages/i })
    ).toBeInTheDocument();
    expect(
      within(quickActions).getByRole('link', { name: /Admin Management/i })
    ).toBeInTheDocument();
    expect(
      within(quickActions).getByRole('link', { name: /Website Settings/i })
    ).toBeInTheDocument();

    const upcoming = screen.getByRole('region', {
      name: 'Upcoming Portal Modules',
    });
    expect(within(upcoming).getByText('Our Presidents')).toBeInTheDocument();
    expect(within(upcoming).getByText('Photo Gallery')).toBeInTheDocument();
  });

  it('scopes Content Admin to Pages & Enquiries and omits Admin, Settings, and Activity sections', async () => {
    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: { accessToken: 'jwt-content', admin: ADMINS.content_admin },
          },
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
            data: {
              role: 'content_admin',
              metrics: {
                pages: SUPER_SUMMARY_DATA.metrics.pages,
                enquiries: SUPER_SUMMARY_DATA.metrics.enquiries,
              },
              unavailableModules: SUPER_SUMMARY_DATA.unavailableModules,
            },
          },
        };
      }
      if (config.url === '/enquiries') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: { enquiries: SAMPLE_ENQUIRIES } },
        };
      }
      throw new Error(`Unexpected API call: ${config.url}`);
    };

    render(
      <MemoryRouter initialEntries={['/admin/dashboard']}>
        <AppRoutes />
      </MemoryRouter>
    );

    await screen.findByText('CMS Pages', {}, { timeout: 4000 });
    expect(screen.getByText('Contact Enquiries')).toBeInTheDocument();
    expect(
      screen.getByRole('region', { name: 'Recent Enquiries' })
    ).toBeInTheDocument();

    expect(
      screen.queryByText('Administrators & Roles')
    ).not.toBeInTheDocument();
    expect(screen.queryByText('Audit Trail')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: 'Recent Administrative Activity' })
    ).not.toBeInTheDocument();

    const quickActions = screen.getByRole('region', { name: 'Quick Actions' });
    expect(
      within(quickActions).getByRole('link', { name: /Manage Pages/i })
    ).toBeInTheDocument();
    expect(
      within(quickActions).getByRole('link', { name: /Create Draft Page/i })
    ).toBeInTheDocument();
    expect(
      within(quickActions).getByRole('link', { name: /Review Enquiries/i })
    ).toBeInTheDocument();
    expect(
      within(quickActions).queryByRole('link', { name: /Admin Management/i })
    ).not.toBeInTheDocument();
    expect(
      within(quickActions).queryByRole('link', { name: /Website Settings/i })
    ).not.toBeInTheDocument();
    expect(
      within(quickActions).queryByRole('link', { name: /Activity Logs/i })
    ).not.toBeInTheDocument();
  });

  it('keeps Events & Gallery Admin strictly scoped without calling /enquiries or fabricating event/gallery stats', async () => {
    let enquiriesCalled = false;

    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: {
              accessToken: 'jwt-events',
              admin: ADMINS.events_gallery_admin,
            },
          },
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
            data: {
              role: 'events_gallery_admin',
              metrics: {},
              unavailableModules: [
                { key: 'gallery', label: 'Photo Gallery', plannedIn: 'Phase 5' },
                { key: 'events', label: 'Events', plannedIn: 'Phase 6' },
              ],
            },
          },
        };
      }
      if (config.url === '/enquiries') {
        enquiriesCalled = true;
        return { status: 403, statusText: 'Forbidden', headers: {}, config, data: {} };
      }
      throw new Error(`Unexpected API call: ${config.url}`);
    };

    render(
      <MemoryRouter initialEntries={['/admin/dashboard']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      await screen.findByText(/Your current Events & Gallery Admin role/i)
    ).toBeInTheDocument();
    expect(enquiriesCalled).toBe(false);

    expect(
      screen.queryByRole('region', { name: 'Authorized Portal Metrics' })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: 'Recent Enquiries' })
    ).not.toBeInTheDocument();

    const upcoming = screen.getByRole('region', {
      name: 'Upcoming Portal Modules',
    });
    expect(within(upcoming).getByText('Photo Gallery')).toBeInTheDocument();
    expect(within(upcoming).getByText('Events')).toBeInTheDocument();
    expect(within(upcoming).getByText('Planned in Phase 5')).toBeInTheDocument();
    expect(within(upcoming).getByText('Planned in Phase 6')).toBeInTheDocument();

    const quickActions = screen.getByRole('region', { name: 'Quick Actions' });
    expect(within(quickActions).getAllByRole('link')).toHaveLength(2);
    expect(
      within(quickActions).getByRole('link', { name: /My Account/i })
    ).toBeInTheDocument();
    expect(
      within(quickActions).getByRole('link', { name: /Public Website/i })
    ).toBeInTheDocument();
  });

  it('handles loading, summary failure + retry, empty states, and duplicate refresh prevention', async () => {
    const summaryDeferred = createDeferred();
    let summaryCallCount = 0;
    let shouldFailFirstSummary = true;
    const manualRefreshDeferred = createDeferred();

    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: { accessToken: 'jwt-super', admin: ADMINS.super_admin },
          },
        };
      }
      if (config.url === '/dashboard/summary') {
        summaryCallCount += 1;
        if (summaryCallCount === 1) {
          return summaryDeferred.promise;
        }
        if (summaryCallCount === 2 && shouldFailFirstSummary) {
          shouldFailFirstSummary = false;
          throw makeAxiosError({
            config,
            status: 500,
            data: { success: false, message: 'Temporary database issue.' },
          });
        }
        if (summaryCallCount === 3) {
          return manualRefreshDeferred.promise;
        }
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: {
              role: 'super_admin',
              metrics: {
                ...SUPER_SUMMARY_DATA.metrics,
                enquiries: {
                  total: 0,
                  pending: 0,
                  byStatus: { new: 0, in_review: 0, resolved: 0, archived: 0 },
                  unassigned: 0,
                },
              },
              recentActivities: [],
              unavailableModules: [],
            },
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
      <MemoryRouter initialEntries={['/admin/dashboard']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      await screen.findByText('Loading Dashboard Summary')
    ).toBeInTheDocument();

    summaryDeferred.reject(
      makeAxiosError({
        config: { url: '/dashboard/summary' },
        status: 500,
        data: { success: false, message: 'Summary temporarily unavailable.' },
      })
    );

    expect(
      await screen.findByText('Summary temporarily unavailable.')
    ).toBeInTheDocument();

    // Retry once (fails with call 2) then succeeds on subsequent retry
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(
      await screen.findByText('Temporary database issue.')
    ).toBeInTheDocument();

    // Manual refresh triggers call 3 and blocks duplicate simultaneous clicks
    const refreshBtn = screen.getByRole('button', { name: 'Refresh Data' });
    fireEvent.click(refreshBtn);
    expect(refreshBtn).toBeDisabled();
    fireEvent.click(refreshBtn);
    await waitFor(() => {
      expect(summaryCallCount).toBe(3);
    });

    manualRefreshDeferred.resolve({
      status: 200,
      statusText: 'OK',
      headers: {},
      config: { url: '/dashboard/summary' },
      data: {
        success: true,
        data: {
          role: 'super_admin',
          metrics: {
            ...SUPER_SUMMARY_DATA.metrics,
            enquiries: {
              total: 0,
              pending: 0,
              byStatus: { new: 0, in_review: 0, resolved: 0, archived: 0 },
              unassigned: 0,
            },
          },
          recentActivities: [],
          unavailableModules: [],
        },
      },
    });

    expect(
      await screen.findByText('No Enquiries Recorded Yet')
    ).toBeInTheDocument();
    expect(screen.getByText('No Recent Enquiries')).toBeInTheDocument();
    expect(screen.getByText('No Recorded Activity Yet')).toBeInTheDocument();
    expect(summaryCallCount).toBe(3);
  });

  it('keeps main dashboard usable when optional /enquiries fails and allows retrying only enquiries', async () => {
    let enquiryAttempt = 0;

    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: { accessToken: 'jwt-super', admin: ADMINS.super_admin },
          },
        };
      }
      if (config.url === '/dashboard/summary') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: SUPER_SUMMARY_DATA },
        };
      }
      if (config.url === '/enquiries') {
        enquiryAttempt += 1;
        if (enquiryAttempt === 1) {
          throw makeAxiosError({
            config,
            status: 500,
            data: { success: false, message: 'Enquiry queue timeout.' },
          });
        }
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: { enquiries: SAMPLE_ENQUIRIES } },
        };
      }
      throw new Error(`Unexpected API call: ${config.url}`);
    };

    render(
      <MemoryRouter initialEntries={['/admin/dashboard']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(await screen.findByText('CMS Pages')).toBeInTheDocument();
    expect(
      await screen.findByText('Recent Enquiries Unavailable')
    ).toBeInTheDocument();
    expect(screen.getByText('Enquiry queue timeout.')).toBeInTheDocument();

    const recentEnquiriesSection = screen.getByRole('region', {
      name: 'Recent Enquiries',
    });
    fireEvent.click(
      within(recentEnquiriesSection).getByRole('button', { name: 'Retry' })
    );

    expect(
      await screen.findByRole('link', { name: /Community Hall Booking Question/i })
    ).toBeInTheDocument();
  });

  it('aborts pending dashboard requests cleanly on unmount without React state warnings', async () => {
    const summaryDeferred = createDeferred();
    let capturedSummarySignal = null;
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: { accessToken: 'jwt-super', admin: ADMINS.super_admin },
          },
        };
      }
      if (config.url === '/dashboard/summary') {
        capturedSummarySignal = config.signal;
        return summaryDeferred.promise;
      }
      if (config.url === '/enquiries') {
        return summaryDeferred.promise;
      }
      throw new Error(`Unexpected API call: ${config.url}`);
    };

    const { unmount } = render(
      <MemoryRouter initialEntries={['/admin/dashboard']}>
        <AppRoutes />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(capturedSummarySignal).toBeTruthy();
      expect(capturedSummarySignal.aborted).toBe(false);
    });

    unmount();

    expect(capturedSummarySignal.aborted).toBe(true);
    summaryDeferred.reject(new Error('Late resolution after unmount'));
    await Promise.resolve();

    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it('redirects to /admin/login with sessionExpired notice when dashboard refresh fails after 401', async () => {
    let refreshAttempt = 0;

    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh') {
        refreshAttempt += 1;
        if (refreshAttempt === 1) {
          return {
            status: 200,
            statusText: 'OK',
            headers: {},
            config,
            data: {
              success: true,
              data: { accessToken: 'short-jwt', admin: ADMINS.super_admin },
            },
          };
        }
        throw makeAxiosError({
          config,
          status: 401,
          data: { success: false, message: 'Refresh cookie expired.' },
        });
      }
      if (config.url === '/dashboard/summary' || config.url === '/enquiries') {
        throw makeAxiosError({
          config,
          status: 401,
          data: { success: false, message: 'Access token expired.' },
        });
      }
      throw new Error(`Unexpected API call: ${config.url}`);
    };

    render(
      <MemoryRouter initialEntries={['/admin/dashboard']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      await screen.findByText(
        'Your session has ended. Please sign in again to continue.'
      )
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Administrator Sign In',
      })
    ).toBeInTheDocument();
  });

  it('translates dashboard chrome and upcoming modules to Gujarati without mutating /admin/dashboard and safely escapes XSS strings', async () => {
    let currentLocation = '';
    const xssEnquiry = [
      {
        ...SAMPLE_ENQUIRIES[0],
        id: 'enq-xss-1',
        fullName: '<img src=x onerror=alert(1)>',
        subject: "<script>alert('xss')</script> Hall Enquiry",
      },
    ];

    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: { accessToken: 'jwt-super', admin: ADMINS.super_admin },
          },
        };
      }
      if (config.url === '/dashboard/summary') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: SUPER_SUMMARY_DATA },
        };
      }
      if (config.url === '/enquiries') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: { enquiries: xssEnquiry } },
        };
      }
      throw new Error(`Unexpected API call: ${config.url}`);
    };

    const { container } = render(
      <MemoryRouter initialEntries={['/admin/dashboard']}>
        <LocationTracker
          onChange={(loc) => {
            currentLocation = loc;
          }}
        />
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      await screen.findByText("<script>alert('xss')</script> Hall Enquiry")
    ).toBeInTheDocument();
    expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeInTheDocument();
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('img[src="x"]')).toBeNull();

    fireEvent.click(screen.getAllByRole('button', { name: 'ગુજરાતી' })[0]);

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'વહીવટકર્તા ડેશબોર્ડ',
      })
    ).toBeInTheDocument();

    expect(currentLocation).toBe('/admin/dashboard');

    const upcoming = screen.getByRole('region', {
      name: 'આગામી પોર્ટલ મોડ્યુલ્સ',
    });
    expect(within(upcoming).getByText('ફોટો ગેલેરી')).toBeInTheDocument();
    expect(within(upcoming).getByText('કાર્યક્રમો')).toBeInTheDocument();
    expect(within(upcoming).queryByText('Photo Gallery')).not.toBeInTheDocument();
  });
});
