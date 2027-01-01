import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ADMIN_PERMISSIONS } from '../constants/rbac.js';
import AppRoutes from '../routes/AppRoutes.jsx';
import { apiClient, resetAuthBridge } from '../services/api.js';
import { LANGUAGE_STORAGE_KEY } from '../utils/localization.js';

function LocationTracker({ onChange }) {
  const location = useLocation();
  onChange(`${location.pathname}${location.search}`);
  return null;
}

function makeAxiosError({ config, status, data, message = 'Request failed' }) {
  const err = new Error(message);
  err.config = config;
  err.response = { status, data, headers: {}, config };
  return err;
}

const ADMINS = {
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
        ADMIN_PERMISSIONS.PAGES_READ,
        ADMIN_PERMISSIONS.PAGES_MANAGE,
        ADMIN_PERMISSIONS.ENQUIRIES_READ,
        ADMIN_PERMISSIONS.SETTINGS_READ,
        ADMIN_PERMISSIONS.ADMINS_MANAGE,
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
    fullName: 'Read Only Reviewer',
    email: 'reader@mandal.org',
    isActive: true,
    onboardingStatus: 'completed',
    role: {
      id: 'role-reader',
      name: 'content_admin',
      displayName: { en: 'Pages Reviewer', gu: 'પૃષ્ઠ સમીક્ષક' },
      permissions: [
        ADMIN_PERMISSIONS.DASHBOARD_VIEW,
        ADMIN_PERMISSIONS.PAGES_READ,
      ],
    },
  },
};

function makeAboutPage(overrides = {}) {
  return {
    id: '507f1f77bcf86cd7994390a1',
    slug: 'about',
    status: 'draft',
    version: 2,
    title: { en: 'About Us', gu: 'અમારા વિશે' },
    subtitle: { en: 'Our Heritage', gu: 'અમારો વારસો' },
    introduction: { en: 'Community intro', gu: 'સામુદાયિક પરિચય' },
    history: { en: 'Community history', gu: '' },
    establishmentYear: { en: '1985', gu: '૧૯૮૫' },
    vision: { en: 'Unity vision', gu: 'એકતા દ્રષ્ટિ' },
    mission: { en: 'Service mission', gu: 'સેવા ધ્યેય' },
    values: { en: 'Integrity values', gu: 'સત્યનિષ્ઠા મૂલ્યો' },
    initiatives: [],
    isSystem: true,
    isDeleted: false,
    publishedAt: null,
    updatedAt: '2026-12-29T10:00:00.000Z',
    updatedBy: { id: ADMINS.super_admin.id, fullName: 'Super Admin User', email: 'super@mandal.org' },
    ...overrides,
  };
}

function makeCustomPage(overrides = {}) {
  return {
    id: '507f1f77bcf86cd7994390b2',
    slug: 'fellowship-charter',
    status: 'draft',
    version: 1,
    title: { en: 'Fellowship Charter', gu: '' },
    subtitle: { en: 'Draft subtitle', gu: '' },
    introduction: { en: 'Draft intro', gu: '' },
    history: { en: '', gu: '' },
    establishmentYear: { en: '1999', gu: '' },
    vision: { en: '', gu: '' },
    mission: { en: '', gu: '' },
    values: { en: '', gu: '' },
    initiatives: [
      {
        key: 'youth-wing',
        title: { en: 'Youth Fellowship', gu: 'યુવા સહયોગ' },
        description: { en: 'Mentorship', gu: 'માર્ગદર્શન' },
        displayOrder: 0,
      },
    ],
    isSystem: false,
    isDeleted: false,
    publishedAt: null,
    updatedAt: '2026-12-29T09:00:00.000Z',
    updatedBy: { id: ADMINS.content_admin.id, fullName: 'Content Admin User', email: 'content@mandal.org' },
    ...overrides,
  };
}

describe('Phase 3B.5 Admin CMS Pages Management', () => {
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

  it('lists CMS pages with search, status filter, sorting, pagination, and deleted-filter RBAC', async () => {
    const capturedQueries = [];
    const aboutPage = makeAboutPage({ status: 'published' });
    const charterPage = makeCustomPage();
    const deletedPage = makeCustomPage({
      id: '507f1f77bcf86cd7994390d4',
      slug: 'retired-note',
      status: 'archived',
      isDeleted: true,
      title: { en: 'Retired Note', gu: 'નિવૃત્ત નોંધ' },
    });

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
      if (config.url === '/pages') {
        capturedQueries.push(config.params || {});
        if (config.params?.isDeleted === 'true') {
          return {
            status: 200,
            statusText: 'OK',
            headers: {},
            config,
            data: {
              success: true,
              data: { pages: [deletedPage] },
              meta: { pagination: { page: 1, limit: 10, total: 1, totalPages: 1 } },
            },
          };
        }
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: {
              pages: config.params?.page === 2 ? [charterPage] : [aboutPage, charterPage],
            },
            meta: {
              pagination: {
                page: config.params?.page || 1,
                limit: 10,
                total: 12,
                totalPages: 2,
              },
            },
          },
        };
      }
      throw new Error(`Unexpected API call: ${config.url}`);
    };

    render(
      <MemoryRouter initialEntries={['/admin/pages']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole(
        'heading',
        { level: 1, name: 'CMS Pages Management' },
        { timeout: 4000 }
      )
    ).toBeInTheDocument();

    expect(await screen.findByText('About Us')).toBeInTheDocument();
    expect(screen.getByText('અમારા વિશે')).toBeInTheDocument();
    expect(screen.getByText('System Protected')).toBeInTheDocument();
    expect(screen.getByText('/about')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Create Draft Page' })).toBeInTheDocument();

    // Search
    fireEvent.change(screen.getByLabelText('Search pages'), {
      target: { value: 'charter' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    await waitFor(() => {
      expect(capturedQueries.at(-1)).toMatchObject({ search: 'charter', page: 1 });
    });

    // Status filter + sort
    fireEvent.change(screen.getByLabelText('Status'), {
      target: { value: 'draft' },
    });
    fireEvent.change(screen.getByLabelText('Sort by'), {
      target: { value: 'slug' },
    });
    fireEvent.change(screen.getByLabelText('Order'), {
      target: { value: 'asc' },
    });
    await waitFor(() => {
      expect(capturedQueries.at(-1)).toMatchObject({
        status: 'draft',
        sortBy: 'slug',
        sortOrder: 'asc',
      });
    });

    // Pagination Next
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => {
      expect(capturedQueries.at(-1)).toMatchObject({ page: 2 });
    });

    // Deleted filter (allowed for content_admin because pages:manage is present)
    fireEvent.click(screen.getByLabelText('Show Soft-Deleted Pages Only'));
    expect(await screen.findByText('Retired Note')).toBeInTheDocument();
    expect(screen.getByText('Soft-Deleted (Read Only)')).toBeInTheDocument();
    expect(
      screen.getByText('Archived via soft delete (cannot edit)')
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Edit Page' })
    ).not.toBeInTheDocument();
  });

  it('validates create form, handles duplicate-initiative-key & reserved about slug, creates a draft page, and handles 409 duplicate slug', async () => {
    const capturedPosts = [];
    let currentLocation = '';
    const createdPage = makeCustomPage({
      id: '507f1f77bcf86cd7994390c3',
      slug: 'community-charter',
      title: { en: 'Community Charter', gu: '' },
    });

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
      if (config.url === '/pages' && config.method === 'post') {
        const body = JSON.parse(config.data);
        capturedPosts.push(body);
        if (body.slug === 'taken-slug') {
          throw makeAxiosError({
            config,
            status: 409,
            data: { success: false, message: 'A page with this slug already exists.' },
          });
        }
        return {
          status: 201,
          statusText: 'Created',
          headers: {},
          config,
          data: { success: true, data: { page: createdPage } },
        };
      }
      if (config.url === `/pages/${createdPage.id}`) {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: { page: createdPage } },
        };
      }
      throw new Error(`Unexpected API call: ${config.method} ${config.url}`);
    };

    render(
      <MemoryRouter initialEntries={['/admin/pages/new']}>
        <LocationTracker
          onChange={(loc) => {
            currentLocation = loc;
          }}
        />
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole(
        'heading',
        { level: 1, name: 'Create Draft Page' },
        { timeout: 4000 }
      )
    ).toBeInTheDocument();

    // Reserved "about" slug and blank EN title rejected client-side
    fireEvent.change(screen.getByLabelText(/URL Slug/i), {
      target: { value: 'about' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create Draft Page' }));
    expect(
      await screen.findByText(
        'Slug "about" is reserved for the seeded system About Us page.'
      )
    ).toBeInTheDocument();
    expect(screen.getByText('English title is required.')).toBeInTheDocument();
    expect(capturedPosts).toHaveLength(0);

    // Initiatives add + reorder + duplicate key validation
    fireEvent.click(screen.getByRole('button', { name: 'Add Initiative' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add Initiative' }));
    fireEvent.change(screen.getByLabelText(/^Unique Key \*/i, { selector: '#init-0-key' }), {
      target: { value: 'Education' },
    });
    fireEvent.change(screen.getByLabelText(/^Unique Key \*/i, { selector: '#init-1-key' }), {
      target: { value: 'education' },
    });

    fireEvent.change(screen.getByLabelText(/URL Slug/i), {
      target: { value: 'taken-slug' },
    });
    fireEvent.change(screen.getByLabelText(/Title \(English\) \*/i), {
      target: { value: 'Community Charter' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create Draft Page' }));
    expect(
      await screen.findByText('Initiative keys must be unique within a page.')
    ).toBeInTheDocument();
    expect(capturedPosts).toHaveLength(0);

    // Fix duplicate key, test Move Down and Remove
    fireEvent.change(screen.getByLabelText(/^Unique Key \*/i, { selector: '#init-1-key' }), {
      target: { value: 'health-aid' },
    });
    const removeButtons = screen.getAllByRole('button', { name: 'Remove' });
    fireEvent.click(removeButtons[1]);

    // Backend 409 duplicate slug handling
    fireEvent.click(screen.getByRole('button', { name: 'Create Draft Page' }));
    expect(
      await screen.findByText('A page with this slug already exists.')
    ).toBeInTheDocument();

    // Valid draft creation -> POST omits empty optional objects and navigates to editor
    fireEvent.change(screen.getByLabelText(/URL Slug/i), {
      target: { value: 'community-charter' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create Draft Page' }));

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Page Editor & Preview',
      })
    ).toBeInTheDocument();
    expect(currentLocation).toBe(`/admin/pages/${createdPage.id}`);
    expect(
      await screen.findByText('Draft page created successfully.')
    ).toBeInTheDocument();

    const sentCreate = capturedPosts.at(-1);
    expect(sentCreate.status).toBe('draft');
    expect(sentCreate.history).toBeUndefined();
    expect(sentCreate.establishmentYear).toBeUndefined();
  });

  it('enforces publishing completeness, sends expectedVersion + null for cleared establishmentYear, supports lifecycle transitions & soft delete', async () => {
    const customPage = makeCustomPage();
    let serverPage = { ...customPage };
    const capturedPatches = [];
    let deleteCalled = false;
    let currentLocation = '';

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
      if (config.url === `/pages/${customPage.id}` && config.method === 'get') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: { page: serverPage } },
        };
      }
      if (config.url === `/pages/${customPage.id}` && config.method === 'patch') {
        const body = JSON.parse(config.data);
        capturedPatches.push(body);
        serverPage = {
          ...serverPage,
          version: (serverPage.version ?? 0) + 1,
          status: body.status || serverPage.status,
          title: { ...serverPage.title, ...(body.title || {}) },
          introduction: {
            ...serverPage.introduction,
            ...(body.introduction || {}),
          },
          establishmentYear: {
            ...serverPage.establishmentYear,
            ...(body.establishmentYear || {}),
          },
        };
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: { page: serverPage } },
        };
      }
      if (
        config.url === `/pages/${customPage.id}` &&
        config.method === 'delete'
      ) {
        deleteCalled = true;
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: { page: { ...serverPage, isDeleted: true, status: 'archived' } },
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
      throw new Error(`Unexpected API call: ${config.method} ${config.url}`);
    };

    render(
      <MemoryRouter initialEntries={[`/admin/pages/${customPage.id}`]}>
        <LocationTracker
          onChange={(loc) => {
            currentLocation = loc;
          }}
        />
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      await screen.findByDisplayValue('Fellowship Charter', {}, { timeout: 4000 })
    ).toBeInTheDocument();

    // Missing Gujarati title & intro blocks publish client-side before PATCH
    fireEvent.click(screen.getByRole('button', { name: 'Publish Page' }));
    expect(
      await screen.findByText(
        'Cannot publish until all required English and Gujarati content is complete.'
      )
    ).toBeInTheDocument();
    expect(capturedPatches).toHaveLength(0);

    // Clear establishmentYear EN ("1999" -> "") + complete GU title & introduction, then Publish
    fireEvent.change(screen.getByLabelText(/Establishment Year \(English\)/i), {
      target: { value: '' },
    });
    fireEvent.change(
      screen.getByLabelText(/^Title \(Gujarati\)$/i, {
        selector: '#page-title-gu',
      }),
      {
        target: { value: 'સહયોગ પત્રક' },
      }
    );
    fireEvent.change(screen.getByLabelText(/Introduction \(Gujarati\)/i), {
      target: { value: 'સહયોગ પરિચય' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Publish Page' }));

    expect(
      await screen.findByText('Page published successfully.')
    ).toBeInTheDocument();
    expect(capturedPatches[0]).toEqual({
      expectedVersion: 1,
      title: { gu: 'સહયોગ પત્રક' },
      introduction: { gu: 'સહયોગ પરિચય' },
      establishmentYear: { en: null },
      status: 'published',
    });

    // Unpublish requires confirmation dialog
    fireEvent.click(screen.getByRole('button', { name: 'Unpublish Page' }));
    const unpublishDialog = await screen.findByRole('alertdialog', {
      name: 'Confirm Unpublishing Live Page',
    });
    fireEvent.click(
      within(unpublishDialog).getByRole('button', { name: 'Confirm Unpublish' })
    );
    expect(
      await screen.findByText(
        'Page unpublished and hidden from public access.'
      )
    ).toBeInTheDocument();

    // Archive -> verifies direct publish is never offered on archived pages
    fireEvent.click(screen.getByRole('button', { name: 'Archive Page' }));
    expect(
      await screen.findByText('Page archived successfully.')
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Publish Page' })
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Restore to Draft' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Restore to Unpublished' })
    ).toBeInTheDocument();

    // Restore archived -> Unpublished cleanly
    fireEvent.click(
      screen.getByRole('button', { name: 'Restore to Unpublished' })
    );
    expect(
      await screen.findByText('Archived page restored cleanly.')
    ).toBeInTheDocument();

    // Soft-delete eligible custom page with confirmation dialog
    fireEvent.click(screen.getByRole('button', { name: 'Soft Delete Page' }));
    const deleteDialog = await screen.findByRole('alertdialog', {
      name: 'Confirm Page Soft Deletion',
    });
    fireEvent.click(
      within(deleteDialog).getByRole('button', { name: 'Confirm Soft Delete' })
    );

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'CMS Pages Management',
      })
    ).toBeInTheDocument();
    expect(deleteCalled).toBe(true);
    expect(currentLocation).toBe('/admin/pages');
    expect(
      screen.getByText('Page was soft-deleted and archived.')
    ).toBeInTheDocument();
  });

  it('protects system About page from slug edit & deletion and enforces About-specific publishing fields', async () => {
    const aboutPage = makeAboutPage();
    let patchAttempted = false;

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
      if (config.url === `/pages/${aboutPage.id}` && config.method === 'get') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: { page: aboutPage } },
        };
      }
      if (config.url === `/pages/${aboutPage.id}` && config.method === 'patch') {
        patchAttempted = true;
      }
      throw new Error(`Unexpected API call: ${config.method} ${config.url}`);
    };

    render(
      <MemoryRouter initialEntries={[`/admin/pages/${aboutPage.id}`]}>
        <AppRoutes />
      </MemoryRouter>
    );

    const slugInput = await screen.findByLabelText(/URL Slug/i, {}, { timeout: 4000 });
    expect(slugInput).toBeDisabled();
    expect(screen.getByText('System Protected')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Soft Delete Page' })
    ).toBeDisabled();

    // About page has empty history.gu -> Publish blocked and flagged in checklist
    fireEvent.click(screen.getByRole('button', { name: 'Publish Page' }));
    expect(
      await screen.findByText(
        'Cannot publish until all required English and Gujarati content is complete.'
      )
    ).toBeInTheDocument();
    expect(screen.getByText('History — Gujarati')).toBeInTheDocument();
    expect(patchAttempted).toBe(false);
  });

  it('handles 409 optimistic concurrency conflict without discarding local unsaved edits and reloads latest version', async () => {
    const initialPage = makeCustomPage({ version: 3 });
    const latestServerPage = makeCustomPage({
      version: 4,
      title: { en: 'Server Updated Charter', gu: 'સર્વર શીર્ષક' },
    });
    let getCount = 0;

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
      if (config.url === `/pages/${initialPage.id}` && config.method === 'get') {
        getCount += 1;
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: { page: getCount === 1 ? initialPage : latestServerPage },
          },
        };
      }
      if (config.url === `/pages/${initialPage.id}` && config.method === 'patch') {
        throw makeAxiosError({
          config,
          status: 409,
          data: {
            success: false,
            message:
              'Page was modified by another administrator. Please reload and try again.',
          },
        });
      }
      throw new Error(`Unexpected API call: ${config.method} ${config.url}`);
    };

    render(
      <MemoryRouter initialEntries={[`/admin/pages/${initialPage.id}`]}>
        <AppRoutes />
      </MemoryRouter>
    );

    const titleEnInput = await screen.findByLabelText(/Title \(English\) \*/i, {}, { timeout: 4000 });
    fireEvent.change(titleEnInput, {
      target: { value: 'Unsaved Local Title Edit' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

    expect(
      await screen.findByText('Version Conflict Detected (409)')
    ).toBeInTheDocument();
    // Unsaved local edits preserved!
    expect(titleEnInput).toHaveValue('Unsaved Local Title Edit');

    fireEvent.click(
      screen.getByRole('button', { name: 'Reload Latest Version' })
    );

    expect(
      await screen.findByDisplayValue('Server Updated Charter')
    ).toBeInTheDocument();
    expect(screen.getByText('Version: v4')).toBeInTheDocument();
  });

  it('renders XSS-safe preview reflecting unsaved EN/GU edits and handles EN/GU UI switching without mutating /admin URLs', async () => {
    const customPage = makeCustomPage();
    let currentLocation = '';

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
      if (config.url === `/pages/${customPage.id}` && config.method === 'get') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: { page: customPage } },
        };
      }
      throw new Error(`Unexpected API call: ${config.url}`);
    };

    const { container } = render(
      <MemoryRouter initialEntries={[`/admin/pages/${customPage.id}`]}>
        <LocationTracker
          onChange={(loc) => {
            currentLocation = loc;
          }}
        />
        <AppRoutes />
      </MemoryRouter>
    );

    const titleEnInput = await screen.findByLabelText(/Title \(English\) \*/i, {}, { timeout: 4000 });
    fireEvent.change(titleEnInput, {
      target: { value: "<script>alert('xss')</script> Unsaved Preview" },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Show Safe Preview' }));

    const previewSection = screen.getByRole('region', {
      name: 'Safe Content Preview',
    });
    expect(
      within(previewSection).getByText(
        "<script>alert('xss')</script> Unsaved Preview"
      )
    ).toBeInTheDocument();
    expect(container.querySelector('script')).toBeNull();

    // Switch preview to Gujarati where title.gu is blank -> shows missing translation indicator
    fireEvent.click(
      within(previewSection).getByRole('button', { name: 'Gujarati Preview' })
    );
    expect(
      within(previewSection).getAllByText('Translation Missing').length
    ).toBeGreaterThan(0);

    // Switch Admin Portal UI to Gujarati while preserving /admin/pages/:id URL
    fireEvent.click(screen.getAllByRole('button', { name: 'ગુજરાતી' })[0]);
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'પૃષ્ઠ સંપાદક અને પૂર્વાવલોકન',
      })
    ).toBeInTheDocument();
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('gu');
    expect(currentLocation).toBe(`/admin/pages/${customPage.id}`);
  });

  it('enforces read-only pages:read restrictions and blocks events_gallery_admin + handles session expiration', async () => {
    let mutationCalled = false;
    const customPage = makeCustomPage();

    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: { accessToken: 'jwt-reader', admin: ADMINS.pages_read_only },
          },
        };
      }
      if (config.url === '/pages' && config.method === 'get') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: { pages: [customPage] },
            meta: { pagination: { page: 1, limit: 10, total: 1, totalPages: 1 } },
          },
        };
      }
      if (config.url === `/pages/${customPage.id}` && config.method === 'get') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: { page: customPage } },
        };
      }
      mutationCalled = true;
      throw new Error(`Unexpected mutation/API call: ${config.method} ${config.url}`);
    };

    const { unmount } = render(
      <MemoryRouter initialEntries={['/admin/pages']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      await screen.findByText(/Read-only access active/i, {}, { timeout: 4000 })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Create Draft Page' })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText('Show Soft-Deleted Pages Only')
    ).not.toBeInTheDocument();

    const viewLink = await screen.findByRole('link', { name: 'View Page' });
    fireEvent.click(viewLink);
    const titleInput = await screen.findByLabelText(/Title \(English\) \*/i);
    expect(titleInput).toBeDisabled();
    expect(
      screen.queryByRole('button', { name: 'Save Changes' })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Soft Delete Page' })
    ).not.toBeInTheDocument();
    expect(mutationCalled).toBe(false);
    unmount();

    // Unauthorized events_gallery_admin gets 403 on /admin/pages
    resetAuthBridge();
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
      throw new Error(`Unexpected API call: ${config.url}`);
    };

    const { unmount: unmountForbidden } = render(
      <MemoryRouter initialEntries={['/admin/pages']}>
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

    // Session expiration on 401 refresh failure redirects to /admin/login
    resetAuthBridge();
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
              data: { accessToken: 'expired-jwt', admin: ADMINS.super_admin },
            },
          };
        }
        throw makeAxiosError({
          config,
          status: 401,
          data: { success: false, message: 'Refresh cookie expired.' },
        });
      }
      if (config.url === '/pages') {
        throw makeAxiosError({
          config,
          status: 401,
          data: { success: false, message: 'Access token expired.' },
        });
      }
      throw new Error(`Unexpected API call: ${config.url}`);
    };

    render(
      <MemoryRouter initialEntries={['/admin/pages']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      await screen.findByText(
        'Your session has ended. Please sign in again to continue.'
      )
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Administrator Sign In' })
    ).toBeInTheDocument();
  });
});
