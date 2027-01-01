import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ADMIN_PERMISSIONS } from '../constants/rbac.js';
import AppRoutes from '../routes/AppRoutes.jsx';
import { apiClient, resetAuthBridge } from '../services/api.js';

const SUPER_ADMIN = {
  id: '507f1f77bcf86cd799439011',
  fullName: 'Super Admin',
  email: 'super@mandal.org',
  isActive: true,
  onboardingStatus: 'completed',
  role: {
    id: 'role-super',
    name: 'super_admin',
    displayName: { en: 'Super Admin', gu: 'સુપર એડમિન' },
    permissions: [
      ADMIN_PERMISSIONS.DASHBOARD_VIEW,
      ADMIN_PERMISSIONS.MEDIA_READ,
      ADMIN_PERMISSIONS.MEDIA_MANAGE,
      ADMIN_PERMISSIONS.GALLERY_MANAGE,
      ADMIN_PERMISSIONS.EVENTS_MANAGE,
      ADMIN_PERMISSIONS.ANNOUNCEMENTS_MANAGE,
    ],
  },
};

describe('Workstreams 6 & 7 Gallery, Events & Announcements Admin & Public CMS', () => {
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

  it('creates an album, bulk-uploads photos, and saves bilingual photo captions on /admin/gallery', async () => {
    const albums = [];
    const images = [];

    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: { accessToken: 'jwt-s', admin: SUPER_ADMIN } },
        };
      }
      if (config.url === '/gallery/albums' && config.method === 'get') {
        return { status: 200, statusText: 'OK', headers: {}, config, data: { success: true, data: { albums } } };
      }
      if (config.url === '/gallery/albums' && config.method === 'post') {
        const body = JSON.parse(config.data);
        const created = { id: 'alb-1', ...body };
        albums.push(created);
        return { status: 201, statusText: 'Created', headers: {}, config, data: { success: true, data: { album: created } } };
      }
      if (config.url === '/gallery/albums/alb-1/images' && config.method === 'get') {
        return { status: 200, statusText: 'OK', headers: {}, config, data: { success: true, data: { images } } };
      }
      if (config.url === '/media/upload-bulk' && config.method === 'post') {
        return {
          status: 201,
          statusText: 'Created',
          headers: {},
          config,
          data: {
            success: true,
            data: {
              assets: [
                {
                  id: 'm-1',
                  url: 'https://res.cloudinary.com/demo/image/upload/v1/gal-1.png',
                  publicId: 'shree-umreth-mandal/gallery/gal-1',
                },
              ],
            },
          },
        };
      }
      if (config.url === '/gallery/albums/alb-1/images' && config.method === 'post') {
        const body = JSON.parse(config.data);
        const created = body.images.map((item, idx) => ({
          id: `img-${idx + 1}`,
          albumId: 'alb-1',
          ...item,
          caption: item.caption || { en: '', gu: '' },
        }));
        images.push(...created);
        return { status: 201, statusText: 'Created', headers: {}, config, data: { success: true, data: { images: created } } };
      }
      if (config.url === '/gallery/images/img-1' && config.method === 'patch') {
        const body = JSON.parse(config.data);
        images[0] = { ...images[0], ...body };
        return { status: 200, statusText: 'OK', headers: {}, config, data: { success: true, data: { image: images[0] } } };
      }
      throw new Error(`Unexpected request: ${config.method} ${config.url}`);
    };

    const { container } = render(
      <MemoryRouter initialEntries={['/admin/gallery']}>
        <AppRoutes />
      </MemoryRouter>
    );

    const albumTitleInput = await screen.findByLabelText(/Album Title \(English\)/i);
    fireEvent.change(albumTitleInput, { target: { value: 'Sharad Purnima 2026' } });
    fireEvent.change(screen.getByLabelText(/Album Title \(Gujarati\)/i), {
      target: { value: 'શરદ પૂનમ ૨૦૨૬' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Create Album/i }));

    expect(await screen.findByText(/Gallery album saved cleanly/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(container.querySelector('#gallery-bulk-upload-input')).toBeInTheDocument();
    });
    const fileInput = container.querySelector('#gallery-bulk-upload-input');
    const photoFile = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], 'utsav.png', {
      type: 'image/png',
    });
    fireEvent.change(fileInput, { target: { files: [photoFile] } });

    expect(await screen.findByText(/Photographs added to album cleanly/i)).toBeInTheDocument();
    expect(images).toHaveLength(1);

    const captionInput = await screen.findByPlaceholderText(/Caption \(English\)/i);
    fireEvent.change(captionInput, { target: { value: 'Garba Circle' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Caption/i }));

    expect(await screen.findByText(/Photograph caption updated cleanly/i)).toBeInTheDocument();
  });

  it('creates an event on /admin/events and an announcement on /admin/announcements', async () => {
    const eventsList = [];
    const annList = [];

    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: { accessToken: 'jwt-s', admin: SUPER_ADMIN } },
        };
      }
      if (config.url === '/events' && config.method === 'get') {
        return { status: 200, statusText: 'OK', headers: {}, config, data: { success: true, data: { events: eventsList } } };
      }
      if (config.url === '/events' && config.method === 'post') {
        const created = { id: 'ev-1', ...JSON.parse(config.data) };
        eventsList.push(created);
        return { status: 201, statusText: 'Created', headers: {}, config, data: { success: true, data: { event: created } } };
      }
      if (config.url === '/announcements' && config.method === 'get') {
        return { status: 200, statusText: 'OK', headers: {}, config, data: { success: true, data: { announcements: annList } } };
      }
      if (config.url === '/announcements' && config.method === 'post') {
        const created = { id: 'ann-1', ...JSON.parse(config.data) };
        annList.push(created);
        return { status: 201, statusText: 'Created', headers: {}, config, data: { success: true, data: { announcement: created } } };
      }
      throw new Error(`Unexpected request: ${config.method} ${config.url}`);
    };

    const { unmount } = render(
      <MemoryRouter initialEntries={['/admin/events']}>
        <AppRoutes />
      </MemoryRouter>
    );

    const slugInput = await screen.findByLabelText(/Event Slug/i);
    fireEvent.change(slugInput, { target: { value: 'annual-meet' } });
    fireEvent.change(screen.getByLabelText(/Event Date/i), {
      target: { value: '2027-01-15' },
    });
    fireEvent.change(screen.getByLabelText(/Event Title \(English\)/i), {
      target: { value: 'Annual Community Meet' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Create Event/i }));

    expect(await screen.findByText(/Event saved cleanly/i)).toBeInTheDocument();
    expect(eventsList).toHaveLength(1);
    unmount();

    render(
      <MemoryRouter initialEntries={['/admin/announcements']}>
        <AppRoutes />
      </MemoryRouter>
    );

    const annSlug = await screen.findByLabelText(/Event Slug/i);
    fireEvent.change(annSlug, { target: { value: 'community-circular' } });
    fireEvent.change(screen.getByLabelText(/Headline \(English\)/i), {
      target: { value: 'Official Circular 2026' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Create Announcement/i }));

    expect(await screen.findByText(/Announcement saved cleanly/i)).toBeInTheDocument();
    expect(annList).toHaveLength(1);
  });

  it('hydrates public GalleryPage, EventsPage, and AnnouncementsPage from /gallery/public, /events/public, and /announcements/public', async () => {
    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/settings/public') {
        return { status: 200, statusText: 'OK', headers: {}, config, data: { success: true, data: { settings: {} } } };
      }
      if (config.url === '/pages/public/about') {
        return { status: 200, statusText: 'OK', headers: {}, config, data: { success: true, data: { page: null } } };
      }
      if (config.url === '/presidents/public') {
        return { status: 200, statusText: 'OK', headers: {}, config, data: { success: true, data: { persons: [], tenures: [], currentPresident: null } } };
      }
      if (config.url === '/committee/public') {
        return { status: 200, statusText: 'OK', headers: {}, config, data: { success: true, data: { term: null, members: [], persons: [] } } };
      }
      if (config.url === '/gallery/public') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: {
              albums: [
                {
                  _id: 'alb-pub-1',
                  title: { en: 'Published Heritage Album', gu: 'પ્રકાશિત વારસો આલ્બમ' },
                  status: 'published',
                },
              ],
              images: [
                {
                  _id: 'img-pub-1',
                  albumId: 'alb-pub-1',
                  url: 'https://res.cloudinary.com/demo/image/upload/v1/pub-1.jpg',
                  caption: { en: 'Heritage Hall Gathering', gu: 'હોલ સંમેલન' },
                  displayOrder: 0,
                },
              ],
            },
          },
        };
      }
      if (config.url === '/events/public') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: {
              events: [
                {
                  _id: 'ev-pub-1',
                  slug: 'diwali-sneh-milan',
                  title: { en: 'Published Diwali Sneh Milan', gu: 'પ્રકાશિત દિવાળી સ્નેહમિલન' },
                  summary: { en: 'Community celebration', gu: 'સમાજ ઉજવણી' },
                  venue: { en: 'Umreth Hall', gu: 'ઉમરેઠ હોલ' },
                  eventDate: '2027-11-05T00:00:00.000Z',
                  status: 'published',
                },
              ],
            },
          },
        };
      }
      if (config.url === '/announcements/public') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: {
              announcements: [
                {
                  _id: 'ann-pub-1',
                  slug: 'education-grant-notice',
                  title: { en: 'Published Education Grant Notice', gu: 'પ્રકાશિત શિક્ષણ સહાય સૂચના' },
                  summary: { en: 'Applications invited', gu: 'અરજીઓ આમંત્રિત' },
                  publishedAt: '2026-12-01T00:00:00.000Z',
                  status: 'published',
                },
              ],
            },
          },
        };
      }
      throw new Error(`Unexpected public call: ${config.url}`);
    };

    const gView = render(
      <MemoryRouter initialEntries={['/en/gallery']}>
        <AppRoutes />
      </MemoryRouter>
    );
    expect(
      (await screen.findAllByText('Published Heritage Album')).length
    ).toBeGreaterThanOrEqual(1);
    gView.unmount();

    const eView = render(
      <MemoryRouter initialEntries={['/en/events']}>
        <AppRoutes />
      </MemoryRouter>
    );
    expect(
      (await screen.findAllByText('Published Diwali Sneh Milan')).length
    ).toBeGreaterThanOrEqual(1);
    eView.unmount();

    render(
      <MemoryRouter initialEntries={['/en/announcements']}>
        <AppRoutes />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getAllByText('Published Education Grant Notice').length).toBeGreaterThanOrEqual(1);
    });
  });
});
