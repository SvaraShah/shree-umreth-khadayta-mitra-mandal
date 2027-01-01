import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ADMIN_PERMISSIONS } from '../constants/rbac.js';
import AppRoutes from '../routes/AppRoutes.jsx';
import { apiClient, resetAuthBridge } from '../services/api.js';

const CONTENT_ADMIN = {
  id: '507f1f77bcf86cd799439012',
  fullName: 'Content Admin',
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
      ADMIN_PERMISSIONS.MEDIA_READ,
      ADMIN_PERMISSIONS.MEDIA_MANAGE,
      ADMIN_PERMISSIONS.PRESIDENTS_MANAGE,
      ADMIN_PERMISSIONS.COMMITTEE_MANAGE,
    ],
  },
};

describe('Workstream 5 Presidents & Committee Admin & Public Integration', () => {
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

  it('creates a person profile and presidential tenure on /admin/presidents', async () => {
    const persons = [];
    const tenures = [];

    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: { accessToken: 'jwt-c', admin: CONTENT_ADMIN } },
        };
      }
      if (config.url === '/presidents/persons' && config.method === 'get') {
        return { status: 200, statusText: 'OK', headers: {}, config, data: { success: true, data: { persons } } };
      }
      if (config.url === '/presidents/tenures' && config.method === 'get') {
        return { status: 200, statusText: 'OK', headers: {}, config, data: { success: true, data: { tenures } } };
      }
      if (config.url === '/presidents/persons' && config.method === 'post') {
        const body = JSON.parse(config.data);
        const created = { id: 'p-1', ...body };
        persons.push(created);
        return { status: 201, statusText: 'Created', headers: {}, config, data: { success: true, data: { person: created } } };
      }
      if (config.url === '/presidents/tenures' && config.method === 'post') {
        const body = JSON.parse(config.data);
        const created = {
          id: 't-1',
          ...body,
          isCurrent: body.toYear === null,
          person: persons[0],
        };
        tenures.push(created);
        return { status: 201, statusText: 'Created', headers: {}, config, data: { success: true, data: { tenure: created } } };
      }
      throw new Error(`Unexpected request: ${config.method} ${config.url}`);
    };

    render(
      <MemoryRouter initialEntries={['/admin/presidents']}>
        <AppRoutes />
      </MemoryRouter>
    );

    const nameEnInput = await screen.findByLabelText(/Full Name \(English\)/i);
    fireEvent.change(nameEnInput, { target: { value: 'Sample President' } });
    fireEvent.change(screen.getByLabelText(/Full Name \(Gujarati\)/i), {
      target: { value: 'નમૂનો પ્રમુખ' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Create Person Profile/i }));

    expect(
      await screen.findByText(/Person profile saved cleanly/i)
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/From Year/i), {
      target: { value: '2022' },
    });
    fireEvent.click(screen.getByLabelText(/Currently Serving/i));
    fireEvent.click(
      screen.getByRole('button', { name: /Create Presidential Tenure/i })
    );

    await waitFor(() => {
      expect(tenures).toHaveLength(1);
    });
    expect(screen.getByText(/Presidential tenure saved cleanly/i)).toBeInTheDocument();
  });

  it('hydrates public PresidentsPage and CommitteePage from /presidents/public and /committee/public', async () => {
    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/settings/public') {
        return { status: 200, statusText: 'OK', headers: {}, config, data: { success: true, data: { settings: {} } } };
      }
      if (config.url === '/pages/public/about') {
        return { status: 200, statusText: 'OK', headers: {}, config, data: { success: true, data: { page: null } } };
      }
      if (config.url === '/presidents/public') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: {
              persons: [
                {
                  _id: 'p1',
                  id: 'p1',
                  name: { en: 'Published Leader One', gu: 'પ્રકાશિત નેતા ૧' },
                  biography: { en: 'Verified bio.', gu: 'પરિચય.' },
                  photo: { url: null, alt: { en: '', gu: '' } },
                },
              ],
              tenures: [
                {
                  _id: 't1',
                  id: 't1',
                  personId: 'p1',
                  fromYear: 2023,
                  toYear: null,
                  status: 'published',
                },
              ],
            },
          },
        };
      }
      if (config.url === '/committee/public') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: {
              term: {
                _id: 'term-1',
                title: { en: 'Sample Executive 2025', gu: 'નમૂનો સમિતિ ૨૦૨૫' },
                status: 'published',
              },
              persons: [
                {
                  _id: 'p1',
                  name: { en: 'Published Leader One', gu: 'પ્રકાશિત નેતા ૧' },
                  photo: { url: null, alt: { en: '', gu: '' } },
                },
              ],
              members: [
                {
                  _id: 'm1',
                  personId: 'p1',
                  designation: { en: 'Treasurer', gu: 'ખજાનચી' },
                  status: 'published',
                },
              ],
            },
          },
        };
      }
      if (config.url === '/gallery/public') {
        return { status: 200, statusText: 'OK', headers: {}, config, data: { success: true, data: { albums: [], images: [] } } };
      }
      if (config.url === '/events/public') {
        return { status: 200, statusText: 'OK', headers: {}, config, data: { success: true, data: { events: [] } } };
      }
      if (config.url === '/announcements/public') {
        return { status: 200, statusText: 'OK', headers: {}, config, data: { success: true, data: { announcements: [] } } };
      }
      throw new Error(`Unexpected public call: ${config.url}`);
    };

    const { unmount } = render(
      <MemoryRouter initialEntries={['/en/presidents']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      (await screen.findAllByText('Published Leader One')).length
    ).toBeGreaterThanOrEqual(1);
    unmount();

    render(
      <MemoryRouter initialEntries={['/en/committee']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(await screen.findByText('Treasurer')).toBeInTheDocument();
    expect(screen.getByText(/Sample Executive 2025/)).toBeInTheDocument();
  });
});
