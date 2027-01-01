import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminErrorBoundary } from '../components/admin/AdminErrorBoundary.jsx';
import { ADMIN_PERMISSIONS } from '../constants/rbac.js';
import AppRoutes from '../routes/AppRoutes.jsx';
import { apiClient, resetAuthBridge } from '../services/api.js';

function makeAxiosError({ config, status, data, message = 'Request failed' }) {
  const err = new Error(message);
  err.config = config;
  if (status !== undefined) {
    err.response = { status, data, headers: {}, config };
  }
  return err;
}

const SUPER_ADMIN = {
  id: '507f1f77bcf86cd799439011',
  fullName: 'Super Admin User',
  email: 'super@mandal.org',
  isActive: true,
  onboardingStatus: 'completed',
  role: {
    id: 'role-super',
    name: 'super_admin',
    displayName: { en: 'Super Admin', gu: 'સુપર એડમિન' },
    permissions: Object.values(ADMIN_PERMISSIONS),
  },
};

const CONTENT_ADMIN = {
  id: '507f1f77bcf86cd799439012',
  fullName: 'Content Admin User',
  email: 'content@mandal.org',
  isActive: true,
  onboardingStatus: 'completed',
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
};

const SETTINGS_READ_ONLY_ADMIN = {
  id: '507f1f77bcf86cd799439099',
  fullName: 'Settings Observer',
  email: 'observer@mandal.org',
  isActive: true,
  onboardingStatus: 'completed',
  role: {
    id: 'role-observer',
    name: 'content_admin',
    displayName: { en: 'Observer', gu: 'નિરીક્ષક' },
    permissions: [
      ADMIN_PERMISSIONS.DASHBOARD_VIEW,
      ADMIN_PERMISSIONS.SETTINGS_READ,
    ],
  },
};

function makeSampleSettings(version = 2) {
  return {
    key: 'site_settings',
    version,
    mandalName: {
      en: 'Shree Umreth Khadayta Mitra Mandal',
      gu: 'શ્રી ઉમરેઠ ખડાયતા મિત્ર મંડળ',
    },
    tagline: {
      en: 'Heritage & Community',
      gu: 'વારસો અને સમુદાય',
    },
    establishmentYear: { en: null, gu: null },
    officialLogo: { url: null, publicId: null, alt: { en: '', gu: '' } },
    heroBanner: { url: null, publicId: null, alt: { en: '', gu: '' } },
    aboutImage: { url: null, publicId: null, alt: { en: '', gu: '' } },
    bannerImages: {
      heritage: { url: null, publicId: null, alt: { en: '', gu: '' } },
      diyas: { url: null, publicId: null, alt: { en: '', gu: '' } },
    },
    contact: {
      address: { en: null, gu: null },
      phone: { en: null, gu: null },
      email: 'info@mandal.org',
      officeHours: { en: null, gu: null },
      googleMapsUrl: null,
      socialLinks: [{ label: 'YouTube', url: 'https://youtube.com/@mandal' }],
    },
    updatedAt: '2026-12-01T10:00:00.000Z',
  };
}

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>
  );
}

function setupAuthResponses(adminProfile, handler) {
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
            accessToken: `jwt-${adminProfile.id}`,
            admin: adminProfile,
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
        data: { success: true, data: { admin: adminProfile } },
      };
    }

    if (handler) {
      return handler(config);
    }

    throw new Error(`Unexpected API request: ${config.method} ${config.url}`);
  };
}

describe('Phase 3B.6–3B.9 Admin Portal Modules & Login 5xx Error Handling', () => {
  const defaultAdapter = apiClient.defaults.adapter;

  beforeEach(() => {
    window.localStorage.clear();
    resetAuthBridge();
  });

  afterEach(() => {
    apiClient.defaults.adapter = defaultAdapter;
    resetAuthBridge();
    window.localStorage.clear();
  });

  it('surfaces backend 500 error instead of networkFailure on AdminLoginPage', async () => {
    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh') {
        throw makeAxiosError({ config, status: 401, data: { message: 'No session' } });
      }
      if (config.url === '/auth/login') {
        throw makeAxiosError({
          config,
          status: 500,
          data: { success: false, message: 'Internal server configuration error.' },
        });
      }
      throw new Error(`Unexpected request: ${config.url}`);
    };

    renderAt('/admin/login');

    const emailInput = await screen.findByLabelText(/Email Address/i);
    const passwordInput = screen.getByPlaceholderText(/Enter your password/i);

    fireEvent.change(emailInput, { target: { value: 'super@mandal.org' } });
    fireEvent.change(passwordInput, { target: { value: 'StrongPass123!' } });
    fireEvent.click(screen.getByRole('button', { name: /^Sign In$/i }));

    expect(
      await screen.findByText(/Internal server configuration error\./i)
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/Unable to reach the Mandal server/i)
    ).not.toBeInTheDocument();
  });

  it('handles Settings updates, validation, read-only enforcement, and 409 conflict reload', async () => {
    const patchPayloads = [];
    let currentSettings = makeSampleSettings(2);

    setupAuthResponses(SUPER_ADMIN, async (config) => {
      if (config.url === '/settings' && config.method === 'get') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: { settings: currentSettings } },
        };
      }
      if (config.url === '/settings' && config.method === 'patch') {
        const body = JSON.parse(config.data);
        patchPayloads.push(body);
        if (patchPayloads.length === 1) {
          throw makeAxiosError({
            config,
            status: 409,
            data: { message: 'Settings modified concurrently.' },
          });
        }
        currentSettings = {
          ...currentSettings,
          version: 4,
          contact: {
            ...currentSettings.contact,
            email: body.contact?.email ?? currentSettings.contact.email,
          },
        };
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: { settings: currentSettings } },
        };
      }
      throw new Error(`Unexpected request: ${config.method} ${config.url}`);
    });

    renderAt('/admin/settings');

    const emailInput = await screen.findByLabelText(
      /Official Email/i,
      {},
      { timeout: 4000 }
    );
    fireEvent.change(emailInput, { target: { value: 'contact@mandal.org' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Website Settings/i }));

    expect(await screen.findByText(/Settings Conflict Detected \(409\)/i)).toBeInTheDocument();
    expect(emailInput).toHaveValue('contact@mandal.org');

    currentSettings = makeSampleSettings(3);
    fireEvent.click(
      screen.getAllByRole('button', { name: /Reload Latest Settings/i })[0]
    );

    await waitFor(() => {
      expect(screen.getByLabelText(/Official Email/i)).toHaveValue('info@mandal.org');
    });

    fireEvent.change(screen.getByLabelText(/Official Email/i), {
      target: { value: 'office@mandal.org' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Website Settings/i }));

    expect(
      await screen.findByText(/Website settings updated successfully/i)
    ).toBeInTheDocument();
    expect(patchPayloads[1]).toEqual({
      expectedVersion: 3,
      contact: { email: 'office@mandal.org' },
    });
  });

  it('enforces read-only Settings UI when missing settings:manage permission', async () => {
    setupAuthResponses(SETTINGS_READ_ONLY_ADMIN, async (config) => {
      if (config.url === '/settings') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: { settings: makeSampleSettings(1) } },
        };
      }
      throw new Error(`Unexpected request: ${config.url}`);
    });

    renderAt('/admin/settings');

    expect(await screen.findByText(/Read-only access active/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Official Email/i)).toBeDisabled();
    expect(
      screen.queryByRole('button', { name: /Save Website Settings/i })
    ).not.toBeInTheDocument();
  });

  it('filters Enquiries list and updates enquiry status + handler assignment with 409 handling', async () => {
    const requestedQueries = [];
    const patchCalls = [];
    let enquiryRecord = {
      id: '507f1f77bcf86cd799439055',
      fullName: 'Ramesh Patel',
      email: 'ramesh@example.com',
      phone: '+919876543210',
      subject: 'Hall Booking Query',
      message: 'Need details for annual community gathering.',
      status: 'new',
      adminNotes: '',
      handledBy: null,
      version: 1,
      createdAt: '2026-12-01T08:00:00.000Z',
    };

    setupAuthResponses(SUPER_ADMIN, async (config) => {
      if (config.url === '/admins') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: { admins: [CONTENT_ADMIN] },
            meta: { pagination: { page: 1, limit: 100, total: 1, totalPages: 1 } },
          },
        };
      }
      if (config.url === '/enquiries') {
        requestedQueries.push(config.params);
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: { enquiries: [enquiryRecord] },
            meta: { pagination: { page: 1, limit: 10, total: 1, totalPages: 1 } },
          },
        };
      }
      if (config.url === `/enquiries/${enquiryRecord.id}` && config.method === 'get') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: { enquiry: enquiryRecord } },
        };
      }
      if (config.url === `/enquiries/${enquiryRecord.id}` && config.method === 'patch') {
        const body = JSON.parse(config.data);
        patchCalls.push(body);
        enquiryRecord = {
          ...enquiryRecord,
          status: body.status || enquiryRecord.status,
          adminNotes: body.adminNotes ?? enquiryRecord.adminNotes,
          handledBy:
            body.handledBy === null
              ? null
              : body.handledBy
              ? { id: CONTENT_ADMIN.id, fullName: CONTENT_ADMIN.fullName, email: CONTENT_ADMIN.email }
              : enquiryRecord.handledBy,
          version: 2,
        };
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: { enquiry: enquiryRecord } },
        };
      }
      throw new Error(`Unexpected request: ${config.method} ${config.url}`);
    });

    const { unmount } = renderAt('/admin/enquiries');
    expect(await screen.findByText('Hall Booking Query')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/^Status$/i), {
      target: { value: 'in_review' },
    });
    await waitFor(() => {
      expect(requestedQueries.some((q) => q.status === 'in_review')).toBe(true);
    });

    unmount();
    resetAuthBridge();

    renderAt(`/admin/enquiries/${enquiryRecord.id}`);
    expect(await screen.findByText('Ramesh Patel')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Enquiry Status/i), {
      target: { value: 'resolved' },
    });
    fireEvent.change(screen.getByLabelText(/Assigned Content Admin/i), {
      target: { value: CONTENT_ADMIN.id },
    });
    fireEvent.change(screen.getByLabelText(/Internal Admin Notes/i), {
      target: { value: 'Confirmed by phone.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Update Enquiry/i }));

    expect(
      await screen.findByText(/Enquiry updated successfully/i)
    ).toBeInTheDocument();
    expect(patchCalls[0]).toEqual({
      expectedVersion: 1,
      status: 'resolved',
      adminNotes: 'Confirmed by phone.',
      handledBy: CONTENT_ADMIN.id,
    });
  });

  it('hides handler assignment dropdown for Content Admin on enquiry detail', async () => {
    const enquiryId = '507f1f77bcf86cd799439056';
    setupAuthResponses(CONTENT_ADMIN, async (config) => {
      if (config.url === `/enquiries/${enquiryId}`) {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: {
              enquiry: {
                id: enquiryId,
                fullName: 'Meera Shah',
                email: 'meera@example.com',
                phone: '',
                subject: 'Membership Question',
                message: 'Please share details.',
                status: 'new',
                adminNotes: '',
                handledBy: null,
                version: 0,
                createdAt: '2026-12-01T08:00:00.000Z',
              },
            },
          },
        };
      }
      throw new Error(`Unexpected request: ${config.method} ${config.url}`);
    });

    renderAt(`/admin/enquiries/${enquiryId}`);
    expect(
      await screen.findByText(/Only Super Admin may assign or reassign enquiries/i)
    ).toBeInTheDocument();
    expect(screen.queryByLabelText(/Assigned Content Admin/i)).not.toBeInTheDocument();
  });

  it('supports Admin management directory, invite, resend onboarding, reset password, and Roles reference', async () => {
    const createdBodies = [];
    const resentIds = [];
    const resetIds = [];

    const adminsList = [
      {
        id: SUPER_ADMIN.id,
        fullName: SUPER_ADMIN.fullName,
        email: SUPER_ADMIN.email,
        role: 'super_admin',
        isActive: true,
        onboardingStatus: 'completed',
        lastLoginAt: '2026-12-01T09:00:00.000Z',
      },
      {
        id: '507f1f77bcf86cd799439077',
        fullName: 'Pending Editor',
        email: 'pending@mandal.org',
        role: 'content_admin',
        isActive: true,
        onboardingStatus: 'pending',
        lastLoginAt: null,
      },
    ];

    setupAuthResponses(SUPER_ADMIN, async (config) => {
      if (config.url === '/admins' && config.method === 'get') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: { admins: adminsList },
            meta: {
              pagination: { page: 1, limit: 10, total: adminsList.length, totalPages: 1 },
            },
          },
        };
      }
      if (config.url === '/roles') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: {
              roles: [
                {
                  id: 'r1',
                  key: 'super_admin',
                  name: 'Super Admin',
                  description: 'Full access',
                  permissions: ['admins:manage', 'settings:manage'],
                },
              ],
            },
          },
        };
      }
      if (config.url === '/admins' && config.method === 'post') {
        const body = JSON.parse(config.data);
        createdBodies.push(body);
        return {
          status: 201,
          statusText: 'Created',
          headers: {},
          config,
          data: {
            success: true,
            data: {
              admin: {
                id: '507f1f77bcf86cd799439088',
                ...body,
                isActive: true,
                onboardingStatus: 'pending',
              },
            },
          },
        };
      }
      if (config.url?.endsWith('/resend-setup') && config.method === 'post') {
        resentIds.push(config.url);
        return { status: 200, statusText: 'OK', headers: {}, config, data: { success: true } };
      }
      if (config.url?.endsWith('/reset-password') && config.method === 'post') {
        resetIds.push(config.url);
        return { status: 200, statusText: 'OK', headers: {}, config, data: { success: true } };
      }
      throw new Error(`Unexpected request: ${config.method} ${config.url}`);
    });

    renderAt('/admin/admins');

    expect(await screen.findByText('Pending Editor')).toBeInTheDocument();
    expect(screen.getByText('Full access')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/^Full Name$/i), {
      target: { value: 'Gallery Helper' },
    });
    fireEvent.change(screen.getByLabelText(/^Email Address$/i), {
      target: { value: 'gallery@mandal.org' },
    });
    fireEvent.change(screen.getByLabelText(/^Assigned Role$/i), {
      target: { value: 'events_gallery_admin' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: /Create & Send Onboarding Invite/i })
    );

    expect(
      await screen.findByText(/Administrator created and onboarding invitation sent/i)
    ).toBeInTheDocument();
    expect(createdBodies[0]).toEqual({
      fullName: 'Gallery Helper',
      email: 'gallery@mandal.org',
      role: 'events_gallery_admin',
    });

    fireEvent.click(
      screen.getByRole('button', { name: /Resend Onboarding Invite/i })
    );
    expect(
      await screen.findByText(/Onboarding setup invitation resent cleanly/i)
    ).toBeInTheDocument();
    expect(resentIds).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: /Send Password Reset/i }));
    fireEvent.click(screen.getByRole('button', { name: /Confirm Send Reset/i }));
    expect(
      await screen.findByText(/Password reset instructions sent cleanly/i)
    ).toBeInTheDocument();
    expect(resetIds).toHaveLength(1);
  });

  it('renders and filters sanitized Activity Logs for Super Admin', async () => {
    const requestedParams = [];
    setupAuthResponses(SUPER_ADMIN, async (config) => {
      if (config.url === '/activity-logs') {
        requestedParams.push(config.params);
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: {
              logs: [
                {
                  id: 'log-1',
                  actorEmail: 'super@mandal.org',
                  actorRole: 'super_admin',
                  action: 'settings.update',
                  resourceType: 'setting',
                  resourceId: 'site_settings',
                  summary: 'Updated official email setting',
                  metadata: { updatedFields: ['contact.email'] },
                  ipAddress: '127.0.0.1',
                  createdAt: '2026-12-01T12:00:00.000Z',
                },
              ],
            },
            meta: { pagination: { page: 1, limit: 20, total: 1, totalPages: 1 } },
          },
        };
      }
      throw new Error(`Unexpected request: ${config.method} ${config.url}`);
    });

    renderAt('/admin/activity-logs');

    expect(await screen.findByText('Updated official email setting')).toBeInTheDocument();
    expect(screen.getByText(/settings\.update/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Resource Type/i), {
      target: { value: 'setting' },
    });
    await waitFor(() => {
      expect(requestedParams.some((p) => p.resourceType === 'setting')).toBe(true);
    });
  });

  it('renders /admin/admins cleanly with real backend nested bilingual role objects, edits self badge, and avoids React child crash', async () => {
    const realShapeAdmins = [
      {
        id: SUPER_ADMIN.id,
        fullName: SUPER_ADMIN.fullName,
        email: SUPER_ADMIN.email,
        isActive: true,
        onboardingStatus: 'completed',
        lastLoginAt: '2026-12-30T08:00:00.000Z',
        role: {
          id: 'role-super',
          name: 'super_admin',
          displayName: { en: 'Super Admin', gu: 'સુપર એડમિન' },
          description: {
            en: 'Full administrative control over administrator accounts and settings.',
            gu: 'સંપૂર્ણ વહીવટી નિયંત્રણ.',
          },
          permissions: ['admins:manage', 'roles:read', 'activity:read'],
        },
      },
    ];

    const realShapeRoles = [
      {
        id: 'role-super',
        name: 'super_admin',
        displayName: { en: 'Super Admin', gu: 'સુપર એડમિન' },
        description: {
          en: 'Full administrative control over administrator accounts and settings.',
          gu: 'સંપૂર્ણ વહીવટી નિયંત્રણ.',
        },
        permissions: ['admins:manage', 'roles:read', 'activity:read'],
        isSystem: true,
      },
      {
        id: 'role-content',
        name: 'content_admin',
        displayName: { en: 'Content Admin', gu: 'કન્ટેન્ટ એડમિન' },
        description: {
          en: 'Manages content modules and contact enquiries.',
          gu: 'સામગ્રી અને પૂછપરછનું સંચાલન કરે છે.',
        },
        permissions: ['pages:read', 'pages:manage'],
        isSystem: true,
      },
    ];

    setupAuthResponses(SUPER_ADMIN, async (config) => {
      if (config.url === '/admins' && config.method === 'get') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: { admins: realShapeAdmins },
            meta: { pagination: { page: 1, limit: 10, total: 1, totalPages: 1 } },
          },
        };
      }
      if (config.url === '/roles') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: { roles: realShapeRoles } },
        };
      }
      throw new Error(`Unexpected request: ${config.method} ${config.url}`);
    });

    renderAt('/admin/admins');

    expect(
      await screen.findByText(
        'Full administrative control over administrator accounts and settings.'
      )
    ).toBeInTheDocument();
    expect(screen.getByText('Current Account')).toBeInTheDocument();
    expect(
      screen.queryByText('Unable to Display This Section')
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Edit Account/i }));
    const editRoleSelect = await screen.findByLabelText(/^Role$/i, {
      selector: 'select[id^="edit-role-"]',
    });
    expect(editRoleSelect.value).toBe('super_admin');
  });

  it('navigates between /admin/admins, /admin/activity-logs, and /admin/account cleanly and loads /auth/me without ErrorBoundary errors', async () => {
    setupAuthResponses(SUPER_ADMIN, async (config) => {
      if (config.url === '/admins') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: { admins: [SUPER_ADMIN] },
            meta: { pagination: { page: 1, limit: 10, total: 1, totalPages: 1 } },
          },
        };
      }
      if (config.url === '/roles') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: {
              roles: [
                {
                  id: 'role-super',
                  name: 'super_admin',
                  displayName: { en: 'Super Admin', gu: 'સુપર એડમિન' },
                  description: { en: 'Real role description', gu: 'વર્ણન' },
                  permissions: ['admins:manage', 'activity:read'],
                },
              ],
            },
          },
        };
      }
      if (config.url === '/activity-logs') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: {
              logs: [
                {
                  id: 'log-real-1',
                  actorEmail: 'super@mandal.org',
                  actorRole: 'super_admin',
                  action: 'event.create',
                  resourceType: 'event',
                  resourceId: '507f1f77bcf86cd799439055',
                  summary: 'Created event "Annual Gathering"',
                  metadata: { status: 'draft' },
                  ipAddress: '127.0.0.1',
                  createdAt: '2026-12-30T10:00:00.000Z',
                },
              ],
            },
            meta: { pagination: { page: 1, limit: 20, total: 1, totalPages: 1 } },
          },
        };
      }
      if (config.url === '/auth/me') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: { admin: SUPER_ADMIN } },
        };
      }
      throw new Error(`Unexpected request: ${config.method} ${config.url}`);
    });

    renderAt('/admin/admins');
    expect(await screen.findByText('Real role description')).toBeInTheDocument();

    const sidebar = screen.getByRole('complementary');
    fireEvent.click(within(sidebar).getByRole('link', { name: 'Activity Logs' }));
    expect(
      await screen.findByText('Created event "Annual Gathering"')
    ).toBeInTheDocument();
    expect(
      screen.queryByText('Unable to Display This Section')
    ).not.toBeInTheDocument();

    fireEvent.click(within(sidebar).getByRole('link', { name: 'My Account' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'My Account & Security' })
    ).toBeInTheDocument();
    expect(screen.getByText('super@mandal.org')).toBeInTheDocument();
    expect(
      screen.queryByText('Unable to Display This Section')
    ).not.toBeInTheDocument();
  }, 15000);

  it('keeps AdminErrorBoundary active on a failing route but resets cleanly when navigating to a healthy route', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    function BrokenSection() {
      throw new Error('Simulated section failure');
    }

    function HealthySection() {
      return <p>Healthy Admin Section</p>;
    }

    const { LanguageProvider } = await import('../context/LanguageContext.jsx');
    const { useLocation } = await import('react-router-dom');

    function BoundaryWrapper() {
      const loc = useLocation();
      return (
        <div>
          <Link to="/admin/healthy">Go Healthy</Link>
          <AdminErrorBoundary resetKey={loc.pathname}>
            <Routes>
              <Route path="/admin/broken" element={<BrokenSection />} />
              <Route path="/admin/healthy" element={<HealthySection />} />
            </Routes>
          </AdminErrorBoundary>
        </div>
      );
    }

    render(
      <MemoryRouter initialEntries={['/admin/broken']}>
        <LanguageProvider>
          <BoundaryWrapper />
        </LanguageProvider>
      </MemoryRouter>
    );

    expect(screen.getByText('Unable to Display This Section')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'Go Healthy' }));
    expect(await screen.findByText('Healthy Admin Section')).toBeInTheDocument();

    consoleSpy.mockRestore();
  });
});
