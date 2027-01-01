import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminErrorBoundary } from '../components/admin/AdminErrorBoundary.jsx';
import { LanguageProvider } from '../context/LanguageContext.jsx';
import { ADMIN_PERMISSIONS } from '../constants/rbac.js';
import AppRoutes from '../routes/AppRoutes.jsx';
import { apiClient, resetAuthBridge } from '../services/api.js';
import { LANGUAGE_STORAGE_KEY } from '../utils/localization.js';

function LocationTracker({ onChange }) {
  const location = useLocation();
  onChange(`${location.pathname}${location.search}`);
  return null;
}

const ROLE_ADMINS = {
  super_admin: {
    id: '507f1f77bcf86cd799439011',
    fullName: 'Super Admin User',
    email: 'super@mandal.org',
    isActive: true,
    onboardingStatus: 'completed',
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
  },
  events_gallery_admin: {
    id: '507f1f77bcf86cd799439013',
    fullName: 'Events Admin User',
    email: 'events@mandal.org',
    isActive: true,
    onboardingStatus: 'completed',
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
  pages_read_only: {
    id: '507f1f77bcf86cd799439014',
    fullName: 'Pages Reader User',
    email: 'reader@mandal.org',
    isActive: true,
    onboardingStatus: 'completed',
    role: {
      id: 'role-reader',
      name: 'content_admin',
      displayName: { en: 'Read Only Reviewer', gu: 'માત્ર વાંચન સમીક્ષક' },
      permissions: [
        ADMIN_PERMISSIONS.DASHBOARD_VIEW,
        ADMIN_PERMISSIONS.PAGES_READ,
      ],
    },
  },
};

function makeAxiosError({ config, status, data, message = 'Request failed' }) {
  const err = new Error(message);
  err.config = config;
  err.response = { status, data, headers: {}, config };
  return err;
}

function configureAuthenticatedMock(adminProfile) {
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
        data: {
          success: true,
          data: { admin: adminProfile },
        },
      };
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

    if (config.url === '/dashboard/summary') {
      return {
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
        data: {
          success: true,
          data: {
            role: adminProfile.role?.name || '',
            metrics: {},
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
        data: {
          success: true,
          data: { enquiries: [] },
          meta: { pagination: { page: 1, limit: 10, total: 0, totalPages: 1 } },
        },
      };
    }

    if (config.url?.startsWith('/enquiries/')) {
      return {
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
        data: {
          success: true,
          data: {
            enquiry: {
              id: config.url.split('/').pop(),
              fullName: 'Sample Visitor',
              email: 'visitor@example.com',
              phone: '',
              subject: 'Sample Subject',
              message: 'Sample visitor message body.',
              status: 'new',
              adminNotes: '',
              handledBy: null,
              version: 0,
              createdAt: '2026-12-01T00:00:00.000Z',
            },
          },
        },
      };
    }

    if (config.url === '/settings') {
      return {
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
        data: {
          success: true,
          data: {
            settings: {
              key: 'site_settings',
              version: 0,
              mandalName: { en: 'Mandal', gu: 'મંડળ' },
              tagline: { en: 'Tagline', gu: 'ટેગલાઈન' },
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
                email: null,
                officeHours: { en: null, gu: null },
                googleMapsUrl: null,
                socialLinks: [],
              },
            },
          },
        },
      };
    }

    if (config.url === '/admins') {
      return {
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
        data: {
          success: true,
          data: { admins: [] },
          meta: { pagination: { page: 1, limit: 10, total: 0, totalPages: 1 } },
        },
      };
    }

    if (config.url === '/roles') {
      return {
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
        data: { success: true, data: { roles: [] } },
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
          data: { logs: [] },
          meta: { pagination: { page: 1, limit: 20, total: 0, totalPages: 1 } },
        },
      };
    }

    if (config.url === '/media') {
      return {
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
        data: {
          success: true,
          data: { assets: [] },
          meta: { pagination: { page: 1, limit: 24, total: 0, totalPages: 1 } },
        },
      };
    }

    if (config.url === '/pages') {
      return {
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
        data: {
          success: true,
          data: { pages: [] },
          meta: { pagination: { page: 1, limit: 10, total: 0, totalPages: 1 } },
        },
      };
    }

    if (config.url?.startsWith('/pages/')) {
      return {
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
        data: {
          success: true,
          data: {
            page: {
              id: config.url.split('/').pop(),
              slug: 'sample-page',
              status: 'draft',
              version: 0,
              title: { en: 'Sample Page', gu: '' },
              subtitle: { en: '', gu: '' },
              introduction: { en: '', gu: '' },
              history: { en: '', gu: '' },
              establishmentYear: { en: null, gu: null },
              vision: { en: '', gu: '' },
              mission: { en: '', gu: '' },
              values: { en: '', gu: '' },
              initiatives: [],
              isSystem: false,
              isDeleted: false,
            },
          },
        },
      };
    }

    throw new Error(`Unexpected API request in layout test: ${config.url}`);
  };
}

describe('Phase 3B.3 Protected Admin Layout, Route Guards & RBAC Navigation', () => {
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

  it('redirects unauthenticated visitors from protected, nested, and unknown /admin/* routes to /admin/login and preserves safe post-login redirect', async () => {
    let currentLoc = '';

    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh') {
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
            data: {
              accessToken: 'jwt-super',
              admin: ROLE_ADMINS.super_admin,
            },
          },
        };
      }
      if (config.url?.startsWith('/pages/')) {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: {
              page: {
                id: config.url.split('/').pop(),
                slug: 'sample-page',
                status: 'draft',
                version: 0,
                title: { en: 'Sample Page', gu: '' },
                initiatives: [],
                isSystem: false,
                isDeleted: false,
              },
            },
          },
        };
      }
      throw new Error(`Unexpected request: ${config.url}`);
    };

    const { unmount } = render(
      <MemoryRouter initialEntries={['/admin/unknown-secret-section']}>
        <LocationTracker
          onChange={(loc) => {
            currentLoc = loc;
          }}
        />
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole(
        'heading',
        {
          level: 1,
          name: 'Administrator Sign In',
        },
        { timeout: 4000 }
      )
    ).toBeInTheDocument();
    expect(currentLoc).toBe('/admin/login');
    expect(screen.queryByText('Admin Section Not Found')).not.toBeInTheDocument();
    unmount();

    resetAuthBridge();

    render(
      <MemoryRouter initialEntries={['/admin/pages/507f1f77bcf86cd799439099']}>
        <LocationTracker
          onChange={(loc) => {
            currentLoc = loc;
          }}
        />
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole(
        'heading',
        {
          level: 1,
          name: 'Administrator Sign In',
        },
        { timeout: 4000 }
      )
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Email Address/i), {
      target: { value: 'super@mandal.org' },
    });
    fireEvent.change(screen.getByLabelText(/^Password \*/i), {
      target: { value: 'StrongPass@2026' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Page Editor & Preview',
      })
    ).toBeInTheDocument();
    expect(currentLoc).toBe('/admin/pages/507f1f77bcf86cd799439099');
  });

  it('shows all 7 authorized modules for Super Admin and allows navigation across protected and unknown admin routes', async () => {
    configureAuthenticatedMock(ROLE_ADMINS.super_admin);

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Administrator Dashboard',
      })
    ).toBeInTheDocument();

    const sidebar = screen.getByRole('complementary');
    const navLinks = within(sidebar).getAllByRole('link');
    const navLabels = navLinks.map((link) => link.textContent);

    expect(navLabels).toContain('Dashboard');
    expect(navLabels).toContain('Pages');
    expect(navLabels).toContain('Enquiries');
    expect(navLabels).toContain('Settings');
    expect(navLabels).toContain('Admin Management');
    expect(navLabels).toContain('Activity Logs');
    expect(navLabels).toContain('My Account');

    fireEvent.click(within(sidebar).getByRole('link', { name: 'Settings' }));
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Website Settings Management',
      })
    ).toBeInTheDocument();

    fireEvent.click(
      within(sidebar).getByRole('link', { name: 'Admin Management' })
    );
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Administrator Management & Roles',
      })
    ).toBeInTheDocument();

    fireEvent.click(within(sidebar).getByRole('link', { name: 'Activity Logs' }));
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Audit & Activity Logs',
      })
    ).toBeInTheDocument();
  });

  it('scopes Content Admin navigation and blocks unauthorized routes with 403 Forbidden state', async () => {
    configureAuthenticatedMock(ROLE_ADMINS.content_admin);

    const { unmount } = render(
      <MemoryRouter initialEntries={['/admin/dashboard']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Administrator Dashboard',
      })
    ).toBeInTheDocument();

    const sidebar = screen.getByRole('complementary');
    expect(
      within(sidebar).getByRole('link', { name: 'Dashboard' })
    ).toBeInTheDocument();
    expect(within(sidebar).getByRole('link', { name: 'Pages' })).toBeInTheDocument();
    expect(
      within(sidebar).getByRole('link', { name: 'Enquiries' })
    ).toBeInTheDocument();
    expect(
      within(sidebar).getByRole('link', { name: 'My Account' })
    ).toBeInTheDocument();

    expect(
      within(sidebar).queryByRole('link', { name: 'Settings' })
    ).not.toBeInTheDocument();
    expect(
      within(sidebar).queryByRole('link', { name: 'Admin Management' })
    ).not.toBeInTheDocument();
    expect(
      within(sidebar).queryByRole('link', { name: 'Activity Logs' })
    ).not.toBeInTheDocument();

    unmount();

    for (const forbiddenPath of [
      '/admin/settings',
      '/admin/admins',
      '/admin/activity-logs',
    ]) {
      resetAuthBridge();
      configureAuthenticatedMock(ROLE_ADMINS.content_admin);

      const { unmount: unmountForbidden } = render(
        <MemoryRouter initialEntries={[forbiddenPath]}>
          <AppRoutes />
        </MemoryRouter>
      );

      expect(
        await screen.findByRole('heading', {
          level: 1,
          name: 'Insufficient Permissions',
        })
      ).toBeInTheDocument();
      unmountForbidden();
    }
  });

  it('scopes Events & Gallery Admin navigation to Dashboard and Account and blocks CMS/Admin routes', async () => {
    configureAuthenticatedMock(ROLE_ADMINS.events_gallery_admin);

    const { unmount } = render(
      <MemoryRouter initialEntries={['/admin/dashboard']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Administrator Dashboard',
      })
    ).toBeInTheDocument();

    const sidebar = screen.getByRole('complementary');
    expect(
      within(sidebar).getByRole('link', { name: 'Dashboard' })
    ).toBeInTheDocument();
    expect(
      within(sidebar).getByRole('link', { name: 'My Account' })
    ).toBeInTheDocument();
    expect(
      within(sidebar).queryByRole('link', { name: 'Pages' })
    ).not.toBeInTheDocument();
    expect(
      within(sidebar).queryByRole('link', { name: 'Enquiries' })
    ).not.toBeInTheDocument();
    expect(
      within(sidebar).queryByRole('link', { name: 'Settings' })
    ).not.toBeInTheDocument();

    unmount();

    for (const forbiddenPath of [
      '/admin/pages',
      '/admin/pages/new',
      '/admin/enquiries',
      '/admin/settings',
      '/admin/admins',
      '/admin/activity-logs',
    ]) {
      resetAuthBridge();
      configureAuthenticatedMock(ROLE_ADMINS.events_gallery_admin);

      const { unmount: unmountForbidden } = render(
        <MemoryRouter initialEntries={[forbiddenPath]}>
          <AppRoutes />
        </MemoryRouter>
      );

      expect(
        await screen.findByRole('heading', {
          level: 1,
          name: 'Insufficient Permissions',
        })
      ).toBeInTheDocument();
      unmountForbidden();
    }
  });

  it('enforces pages:manage on /admin/pages/new and keeps pages:read-only admins in read-only mode on /admin/pages/:id', async () => {
    configureAuthenticatedMock(ROLE_ADMINS.pages_read_only);

    const { unmount } = render(
      <MemoryRouter initialEntries={['/admin/pages/507f1f77bcf86cd799439020']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Page Editor & Preview',
      })
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Read-only access active/i)
    ).toBeInTheDocument();
    unmount();

    resetAuthBridge();
    configureAuthenticatedMock(ROLE_ADMINS.pages_read_only);

    render(
      <MemoryRouter initialEntries={['/admin/pages/new']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Insufficient Permissions',
      })
    ).toBeInTheDocument();
  });

  it('maintains active sidebar indicator on nested routes, renders breadcrumbs, and shows 404 for unknown authenticated admin paths', async () => {
    configureAuthenticatedMock(ROLE_ADMINS.super_admin);

    const { unmount } = render(
      <MemoryRouter initialEntries={['/admin/pages/new']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Create Draft Page',
      })
    ).toBeInTheDocument();

    const sidebar = screen.getByRole('complementary');
    const pagesNav = within(sidebar).getByRole('link', { name: 'Pages' });
    expect(pagesNav).toHaveAttribute('aria-current', 'page');

    const breadcrumbNav = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(within(breadcrumbNav).getByText('Admin Portal')).toBeInTheDocument();
    expect(within(breadcrumbNav).getByText('Pages')).toBeInTheDocument();
    expect(within(breadcrumbNav).getByText('New Page')).toBeInTheDocument();
    unmount();

    resetAuthBridge();
    configureAuthenticatedMock(ROLE_ADMINS.super_admin);

    render(
      <MemoryRouter initialEntries={['/admin/does-not-exist']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Admin Section Not Found',
      })
    ).toBeInTheDocument();
  });

  it('supports accessible mobile drawer opening, navigation auto-close, Escape key close, and focus restoration', async () => {
    configureAuthenticatedMock(ROLE_ADMINS.super_admin);

    render(
      <MemoryRouter initialEntries={['/admin/dashboard']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Administrator Dashboard',
      })
    ).toBeInTheDocument();

    const menuToggle = screen.getByRole('button', {
      name: 'Open navigation menu',
    });
    expect(menuToggle).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(menuToggle);

    const drawer = await screen.findByRole('dialog', {
      name: 'Administrator mobile navigation',
    });
    expect(menuToggle).toHaveAttribute('aria-expanded', 'true');

    const closeBtn = within(drawer).getByRole('button', {
      name: 'Close navigation menu',
    });
    expect(closeBtn).toHaveFocus();

    fireEvent.keyDown(document, { key: 'Escape' });

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', {
          name: 'Administrator mobile navigation',
        })
      ).not.toBeInTheDocument();
    });
    expect(menuToggle).toHaveFocus();
    expect(menuToggle).toHaveAttribute('aria-expanded', 'false');

    // Re-open and close via clicking a drawer navigation link
    fireEvent.click(menuToggle);
    const reopenedDrawer = await screen.findByRole('dialog', {
      name: 'Administrator mobile navigation',
    });
    fireEvent.click(within(reopenedDrawer).getByRole('link', { name: 'Pages' }));

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'CMS Pages Management',
      })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('dialog', {
        name: 'Administrator mobile navigation',
      })
    ).not.toBeInTheDocument();
  });

  it('closes the mobile drawer when clicking the backdrop and restores focus and aria-expanded on the trigger', async () => {
    configureAuthenticatedMock(ROLE_ADMINS.super_admin);

    render(
      <MemoryRouter initialEntries={['/admin/dashboard']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Administrator Dashboard',
      })
    ).toBeInTheDocument();

    const menuToggle = screen.getByRole('button', {
      name: 'Open navigation menu',
    });
    expect(menuToggle).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(menuToggle);

    const drawer = await screen.findByRole('dialog', {
      name: 'Administrator mobile navigation',
    });
    expect(drawer).toBeVisible();
    expect(menuToggle).toHaveAttribute('aria-expanded', 'true');

    const closeBtn = within(drawer).getByRole('button', {
      name: 'Close navigation menu',
    });
    expect(closeBtn).toHaveFocus();

    // Clicking inside the drawer panel itself must not close the drawer
    const portalLabel = within(drawer).getByText(
      'Mandal Administration Portal'
    );
    fireEvent.click(portalLabel);
    expect(
      screen.getByRole('dialog', {
        name: 'Administrator mobile navigation',
      })
    ).toBeVisible();

    const backdrop = screen.getByTestId('admin-mobile-drawer-backdrop');
    expect(backdrop).toHaveAttribute('aria-hidden', 'true');
    expect(backdrop).not.toBe(closeBtn);
    expect(backdrop).not.toContainElement(closeBtn);
    expect(backdrop).not.toContainElement(portalLabel);

    fireEvent.click(backdrop);

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', {
          name: 'Administrator mobile navigation',
        })
      ).not.toBeInTheDocument();
    });
    expect(menuToggle).toHaveFocus();
    expect(menuToggle).toHaveAttribute('aria-expanded', 'false');
  });

  it('switches between EN and Gujarati inside /admin/* without changing the URL path and handles topbar Sign Out', async () => {
    configureAuthenticatedMock(ROLE_ADMINS.super_admin);
    let currentLoc = '';

    render(
      <MemoryRouter initialEntries={['/admin/enquiries/507f1f77bcf86cd799439030']}>
        <LocationTracker
          onChange={(loc) => {
            currentLoc = loc;
          }}
        />
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Enquiry Review Detail',
      })
    ).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: 'ગુજરાતી' })[0]);

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'પૂછપરછ સમીક્ષા વિગત',
      })
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('gu');
      expect(currentLoc).toBe('/admin/enquiries/507f1f77bcf86cd799439030');
    });

    fireEvent.click(screen.getByRole('button', { name: 'સાઇન આઉટ' }));

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'વહીવટકર્તા સાઇન ઇન',
      })
    ).toBeInTheDocument();
    expect(currentLoc).toBe('/admin/login');
  });

  it('redirects to /admin/login with sessionExpired notice when token refresh fails mid-navigation', async () => {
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
              data: {
                accessToken: 'short-lived-jwt',
                admin: ROLE_ADMINS.super_admin,
              },
            },
          };
        }
        throw makeAxiosError({
          config,
          status: 401,
          data: { success: false, message: 'Refresh token expired.' },
        });
      }

      if (config.url === '/auth/me') {
        throw makeAxiosError({
          config,
          status: 401,
          data: { success: false, message: 'Access token expired.' },
        });
      }

      throw new Error(`Unexpected call: ${config.url}`);
    };

    render(
      <MemoryRouter initialEntries={['/admin/account']}>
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

  it('catches runtime errors inside AdminErrorBoundary and recovers on retry', () => {
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});
    let shouldThrow = true;

    function Bomb() {
      if (shouldThrow) {
        throw new Error('Simulated render crash');
      }
      return <div>Recovered Content</div>;
    }

    render(
      <MemoryRouter initialEntries={['/admin/dashboard']}>
        <LanguageProvider>
          <AdminErrorBoundary>
            <Bomb />
          </AdminErrorBoundary>
        </LanguageProvider>
      </MemoryRouter>
    );

    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Unable to Display This Section',
      })
    ).toBeInTheDocument();

    shouldThrow = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(screen.getByText('Recovered Content')).toBeInTheDocument();

    consoleErrorSpy.mockRestore();
  });
});
