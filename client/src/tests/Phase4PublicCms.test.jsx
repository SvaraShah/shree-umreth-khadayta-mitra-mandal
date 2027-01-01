import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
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

function makeOk(config, data) {
  return {
    status: 200,
    statusText: 'OK',
    headers: {},
    config,
    data: { success: true, data },
  };
}

function baseEmptyAdapter(overrides = {}) {
  return async (config) => {
    const key = `${String(config.method || 'GET').toUpperCase()} ${config.url}`;
    if (overrides[key]) {
      return overrides[key](config);
    }
    if (config.url === '/settings/public') {
      return makeOk(config, { settings: {} });
    }
    if (config.url === '/pages/public/about') {
      throw makeAxiosError({
        config,
        status: 404,
        data: { success: false, message: 'Published page not found.' },
      });
    }
    if (config.url === '/presidents/public') {
      return makeOk(config, { persons: [], tenures: [], currentPresident: null });
    }
    if (config.url === '/committee/public') {
      return makeOk(config, { term: null, members: [], persons: [] });
    }
    if (config.url === '/gallery/public') {
      return makeOk(config, { albums: [], images: [] });
    }
    if (config.url === '/events/public') {
      return makeOk(config, { events: [] });
    }
    if (config.url === '/announcements/public') {
      return makeOk(config, { announcements: [] });
    }
    throw makeAxiosError({
      config,
      status: 404,
      data: { success: false, message: 'Not found' },
    });
  };
}

describe('Phase 4 Public Website CMS Integration & QA', () => {
  const defaultAdapter = apiClient.defaults.adapter;

  afterEach(() => {
    apiClient.defaults.adapter = defaultAdapter;
    resetAuthBridge();
  });

  it('prevents demo/fallback flashes while loading and shows genuine empty states instead of demo content when CMS returns empty lists', async () => {
    let resolveSettings;
    let resolveEvents;
    let resolveAbout;

    apiClient.defaults.adapter = (config) => {
      if (config.url === '/settings/public') {
        return new Promise((resolve) => {
          resolveSettings = () => resolve(makeOk(config, { settings: {} }));
        });
      }
      if (config.url === '/pages/public/about') {
        return new Promise((resolve, reject) => {
          resolveAbout = () =>
            reject(
              makeAxiosError({
                config,
                status: 404,
                data: { success: false, message: 'Draft only' },
              })
            );
        });
      }
      if (config.url === '/events/public') {
        return new Promise((resolve) => {
          resolveEvents = () => resolve(makeOk(config, { events: [] }));
        });
      }
      return baseEmptyAdapter()(config);
    };

    render(
      <MemoryRouter initialEntries={['/en']}>
        <AppRoutes />
      </MemoryRouter>
    );

    // During in-flight fetch, loading indicators appear and zero demo or fallback About copy flashes
    expect(
      await screen.findAllByText('Loading official Mandal content...')
    ).not.toHaveLength(0);
    expect(screen.queryByText('Illustrative Demo')).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Shree Umreth Khadayta Mitra Mandal serves as/i)
    ).not.toBeInTheDocument();

    resolveSettings();
    resolveAbout();
    resolveEvents();

    // After live CMS returns empty lists & 404 About, genuine empty/pending states render (never demo data)
    expect(
      await screen.findByText('No published upcoming or recent events available yet.')
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'The official About Us page is currently being prepared by the Mandal administration and will be published shortly.'
      )
    ).toBeInTheDocument();
    expect(screen.queryByText('Illustrative Demo')).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Temporary heritage visual/i)
    ).toBeInTheDocument();
  });

  it('displays per-module error states with functional retry recovery', async () => {
    let failEvents = true;
    apiClient.defaults.adapter = baseEmptyAdapter({
      'GET /events/public': (config) => {
        if (failEvents) {
          throw makeAxiosError({
            config,
            status: 503,
            data: { message: 'Temporary outage' },
          });
        }
        return makeOk(config, {
          events: [
            {
              _id: 'evt-retry-1',
              slug: 'recovered-gathering',
              status: 'published',
              eventDate: '2099-08-20T10:00:00.000Z',
              title: { en: 'Recovered Live Event', gu: 'પુનઃપ્રાપ્ત કાર્યક્રમ' },
              summary: { en: 'Loaded after retry.', gu: 'ફરી પ્રયાસ બાદ લોડ' },
              venue: { en: 'Umreth Hall', gu: 'ઉમરેઠ હોલ' },
            },
          ],
        });
      },
    });

    render(
      <MemoryRouter initialEntries={['/en/events']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      await screen.findByText('Unable to Load Content')
    ).toBeInTheDocument();

    failEvents = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));

    expect(
      await screen.findByRole('heading', { level: 3, name: 'Recovered Live Event' })
    ).toBeInTheDocument();
  });

  it('updates route-specific bilingual SEO metadata cleanly across navigation without leaving stale tags', async () => {
    apiClient.defaults.adapter = baseEmptyAdapter({
      'GET /settings/public': (config) =>
        makeOk(config, {
          settings: {
            mandalName: { en: 'Custom Mandal Name', gu: 'કસ્ટમ મંડળ નામ' },
            seo: {
              defaultMetaTitle: {
                en: 'Home SEO Default Title',
                gu: 'મુખપૃષ્ઠ SEO શીર્ષક',
              },
              defaultMetaDescription: {
                en: 'Home SEO Default Description',
                gu: 'મુખપૃષ્ઠ SEO વર્ણન',
              },
              keywords: { en: 'umreth, mandal', gu: 'ઉમરેઠ, મંડળ' },
              ogImage: {
                url: 'https://res.cloudinary.com/demo/image/upload/v1/home-og.jpg',
                alt: { en: 'Home OG', gu: 'Home OG' },
              },
            },
          },
        }),
      'GET /pages/public/about': (config) =>
        makeOk(config, {
          page: {
            slug: 'about',
            title: { en: 'About CMS Heading', gu: 'અમારા વિશે CMS' },
            subtitle: { en: 'About CMS Subtitle', gu: 'પેટાશીર્ષક' },
            introduction: { en: 'Live intro copy.', gu: 'પરિચય' },
            history: { en: 'Live history copy.', gu: 'ઇતિહાસ' },
            vision: { en: 'Live vision', gu: 'દ્રષ્ટિ' },
            mission: { en: 'Live mission', gu: 'ધ્યેય' },
            values: { en: 'Live values', gu: 'મૂલ્યો' },
            initiatives: [],
            seo: {
              metaTitle: { en: 'About Custom Meta Title', gu: 'અમારા વિશે મેટા' },
              metaDescription: { en: 'About Custom Meta Desc', gu: 'મેટા વર્ણન' },
              ogImage: {
                url: 'https://res.cloudinary.com/demo/image/upload/v1/about-og.jpg',
                alt: { en: 'About OG', gu: 'About OG' },
              },
            },
          },
        }),
    });

    render(
      <MemoryRouter initialEntries={['/en/about']}>
        <AppRoutes />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(document.title).toBe('About Custom Meta Title | Custom Mandal Name');
      expect(
        document.head.querySelector('meta[name="description"]')?.getAttribute('content')
      ).toBe('About Custom Meta Desc');
      expect(
        document.head.querySelector('meta[property="og:image"]')?.getAttribute('content')
      ).toBe('https://res.cloudinary.com/demo/image/upload/v1/about-og.jpg');
    });

    const primaryNav = screen.getByRole('navigation', {
      name: 'Primary navigation',
    });
    fireEvent.click(within(primaryNav).getByRole('link', { name: 'Our Presidents' }));

    await waitFor(() => {
      expect(document.title).toBe('Our Presidents | Custom Mandal Name');
      expect(
        document.head.querySelector('meta[name="description"]')?.getAttribute('content')
      ).not.toBe('About Custom Meta Desc');
    });

    fireEvent.click(within(primaryNav).getByRole('link', { name: 'Home' }));

    await waitFor(() => {
      expect(document.title).toBe('Home SEO Default Title');
      expect(
        document.head.querySelector('meta[name="description"]')?.getAttribute('content')
      ).toBe('Home SEO Default Description');
      expect(
        document.head.querySelector('meta[property="og:image"]')?.getAttribute('content')
      ).toBe('https://res.cloudinary.com/demo/image/upload/v1/home-og.jpg');
    });

    fireEvent.click(screen.getAllByRole('button', { name: 'ગુજરાતી' })[0]);

    await waitFor(() => {
      expect(document.documentElement.lang).toBe('gu');
      expect(document.title).toBe('મુખપૃષ્ઠ SEO શીર્ષક');
      expect(
        document.head.querySelector('meta[property="og:locale"]')?.getAttribute('content')
      ).toBe('gu_IN');
    });
  });

  it('hydrates direct event and announcement detail URLs via slug endpoints, links bidirectional published albums, and blocks unpublished album photos', async () => {
    apiClient.defaults.adapter = baseEmptyAdapter({
      'GET /gallery/public': (config) =>
        makeOk(config, {
          albums: [
            {
              _id: 'alb-linked-1',
              status: 'published',
              eventId: 'ev-slug-1',
              title: { en: 'Linked Event Album', gu: 'સંબંધિત આલ્બમ' },
            },
            {
              _id: 'alb-draft-hidden',
              status: 'draft',
              eventId: 'ev-slug-1',
              title: { en: 'Draft Album Hidden', gu: 'ડ્રાફ્ટ આલ્બમ' },
            },
          ],
          images: [
            {
              _id: 'img-linked-1',
              albumId: 'alb-linked-1',
              url: 'https://res.cloudinary.com/demo/image/upload/v1/linked.jpg',
              caption: { en: 'Published Event Photo', gu: 'પ્રકાશિત તસવીર' },
              displayOrder: 1,
            },
            {
              _id: 'img-draft-leak',
              albumId: 'alb-draft-hidden',
              url: 'https://res.cloudinary.com/demo/image/upload/v1/leak.jpg',
              caption: { en: 'Should Never Appear', gu: 'ગુપ્ત' },
              displayOrder: 2,
            },
          ],
        }),
      'GET /events/public/direct-gathering': (config) =>
        makeOk(config, {
          event: {
            _id: 'ev-slug-1',
            slug: 'direct-gathering',
            status: 'published',
            eventDate: '2099-10-15T10:00:00.000Z',
            title: { en: 'Direct Slug Gathering', gu: 'સીધો સ્લગ કાર્યક્રમ' },
            summary: { en: 'Direct slug summary', gu: 'સારાંશ' },
            description: { en: 'Full event details fetched by slug.', gu: 'પૂર્ણ વિગત.' },
            venue: { en: 'Community Hall', gu: 'સમાજ હોલ' },
          },
        }),
      'GET /announcements/public/direct-circular': (config) =>
        makeOk(config, {
          announcement: {
            _id: 'ann-slug-1',
            slug: 'direct-circular',
            status: 'published',
            publishedAt: '2026-12-20T10:00:00.000Z',
            title: { en: 'Direct Circular Notice', gu: 'સીધો પરિપત્ર' },
            summary: { en: 'Circular summary', gu: 'સારાંશ' },
            description: { en: 'Full announcement text by slug.', gu: 'પૂર્ણ જાહેરાત.' },
          },
        }),
    });

    const eventView = render(
      <MemoryRouter initialEntries={['/en/events/direct-gathering']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      await screen.findByText('Full event details fetched by slug.')
    ).toBeInTheDocument();
    expect(screen.getByAltText('Published Event Photo')).toBeInTheDocument();
    expect(screen.queryByAltText('Should Never Appear')).not.toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'View Event Gallery' })
    ).toHaveAttribute('href', '/en/gallery?album=alb-linked-1');

    fireEvent.click(screen.getByRole('link', { name: 'View Event Gallery' }));

    expect(
      await screen.findByRole('button', { name: 'Linked Event Album', pressed: true })
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'All Albums' }));
    expect(
      screen.getByRole('button', { name: 'All Albums', pressed: true })
    ).toBeInTheDocument();

    eventView.unmount();

    const annView = render(
      <MemoryRouter initialEntries={['/en/announcements/direct-circular']}>
        <AppRoutes />
      </MemoryRouter>
    );
    expect(
      await screen.findByText('Full announcement text by slug.')
    ).toBeInTheDocument();
    annView.unmount();

    render(
      <MemoryRouter initialEntries={['/en/events/unpublished-missing']}>
        <AppRoutes />
      </MemoryRouter>
    );
    expect(await screen.findByText('Event Not Found')).toBeInTheDocument();
  });

  it('supports public /pages/:slug for published CMS pages and returns Not Found for unpublished slugs', async () => {
    apiClient.defaults.adapter = baseEmptyAdapter({
      'GET /pages/public/community-constitution': (config) =>
        makeOk(config, {
          page: {
            slug: 'community-constitution',
            title: { en: 'Community Constitution', gu: 'મંડળનું બંધારણ' },
            subtitle: { en: 'Guiding charter', gu: 'માર્ગદર્શક નિયમો' },
            introduction: {
              en: 'Published custom CMS page body.',
              gu: 'પ્રકાશિત કસ્ટમ પૃષ્ઠ લખાણ.',
            },
            history: { en: '', gu: '' },
            establishmentYear: null,
            vision: { en: '', gu: '' },
            mission: { en: '', gu: '' },
            values: { en: '', gu: '' },
            initiatives: [],
            seo: {
              metaTitle: { en: 'Constitution Meta', gu: 'બંધારણ' },
              metaDescription: { en: 'Charter summary', gu: 'સારાંશ' },
            },
          },
        }),
    });

    const pubView = render(
      <MemoryRouter initialEntries={['/en/pages/community-constitution']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      await screen.findByText('Published custom CMS page body.')
    ).toBeInTheDocument();
    expect(
      screen.queryByText('[CONTENT REQUIRED FROM MANDAL]')
    ).not.toBeInTheDocument();
    pubView.unmount();

    render(
      <MemoryRouter initialEntries={['/gu/pages/draft-secret-page']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole('heading', { level: 1, name: 'પૃષ્ઠ મળ્યું નથી' })
    ).toBeInTheDocument();
  });

  it('hydrates Header, Footer, and Homepage intro/image caption from CMS Settings without hardcoded placeholder captions', async () => {
    apiClient.defaults.adapter = baseEmptyAdapter({
      'GET /settings/public': (config) =>
        makeOk(config, {
          settings: {
            mandalName: { en: 'Umreth Heritage Trust', gu: 'ઉમરેઠ ટ્રસ્ટ' },
            tagline: { en: 'Service & Heritage', gu: 'સેવા અને વારસો' },
            aboutImage: {
              url: 'https://res.cloudinary.com/demo/image/upload/v1/official-hall.jpg',
              alt: { en: 'Official Mandal Hall', gu: 'સત્તાવાર મંડળ હોલ' },
            },
            homepage: {
              heroSubtitle: {
                en: 'CMS Driven Hero & Footer Subtitle',
                gu: 'CMS સબટાઈટલ',
              },
              introDescription: {
                en: 'Custom CMS community intro paragraph.',
                gu: 'કસ્ટમ પરિચય.',
              },
            },
          },
        }),
    });

    render(
      <MemoryRouter initialEntries={['/en']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      await screen.findByText('Custom CMS community intro paragraph.')
    ).toBeInTheDocument();
    // Static baseline supporting paragraph & temporary heritage caption are omitted when CMS content/photo are set
    expect(
      screen.queryByText(/Temporary heritage visual/i)
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Rooted in shared traditions and mutual goodwill/i)
    ).not.toBeInTheDocument();

    const header = screen.getByRole('banner');
    expect(within(header).getByText('Umreth Heritage Trust')).toBeInTheDocument();

    const footer = screen.getByRole('contentinfo');
    expect(
      within(footer).getByText('CMS Driven Hero & Footer Subtitle')
    ).toBeInTheDocument();
    expect(
      within(footer).getByText(/Umreth Heritage Trust\. All rights reserved\./i)
    ).toBeInTheDocument();
  });
});
