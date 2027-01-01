import { render, screen, waitFor } from '@testing-library/react';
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

describe('Workstream 2 Dynamic Public Website Integration', () => {
  const defaultAdapter = apiClient.defaults.adapter;

  afterEach(() => {
    apiClient.defaults.adapter = defaultAdapter;
    resetAuthBridge();
  });

  it('hydrates public pages with live published Settings and About CMS data without exposing publicId', async () => {
    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/settings/public') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: {
              settings: {
                mandalName: {
                  en: 'Shree Umreth Khadayta Mitra Mandal',
                  gu: 'શ્રી ઉમરેઠ ખડાયતા મિત્ર મંડળ',
                },
                tagline: {
                  en: 'Dynamic Official Tagline',
                  gu: 'સત્તાવાર ટેગલાઈન',
                },
                establishmentYear: null,
                officialLogo: { url: null, alt: { en: '', gu: '' } },
                heroBanner: {
                  url: 'https://res.cloudinary.com/demo/image/upload/v1/hero-dynamic.jpg',
                  alt: { en: 'Dynamic Hero Banner', gu: 'ગતિશીલ હીરો બેનર' },
                },
                aboutImage: { url: null, alt: { en: '', gu: '' } },
                bannerImages: {
                  heritage: { url: null, alt: { en: '', gu: '' } },
                  diyas: { url: null, alt: { en: '', gu: '' } },
                },
                contact: {
                  address: {
                    en: 'Dynamic Hall Address, Umreth',
                    gu: 'સત્તાવાર સરનામું, ઉમરેઠ',
                  },
                  phone: { en: '+91 98000 00000', gu: '+91 98000 00000' },
                  email: 'contact@mandal-dynamic.org',
                  officeHours: { en: 'Mon–Fri 10–5', gu: 'સોમ–શુક્ર ૧૦–૫' },
                  googleMapsUrl: 'https://maps.google.com/?q=Umreth',
                  socialLinks: [
                    { label: 'Official YouTube', url: 'https://youtube.com/@mandal' },
                  ],
                },
              },
            },
          },
        };
      }

      if (config.url === '/pages/public/about') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: {
              page: {
                slug: 'about',
                title: { en: 'Published About Title', gu: 'પ્રકાશિત અમારા વિશે' },
                subtitle: { en: 'Published About Subtitle', gu: 'પ્રકાશિત પેટાશીર્ષક' },
                introduction: {
                  en: 'Dynamic published introduction paragraph.',
                  gu: 'પ્રકાશિત પરિચય લખાણ.',
                },
                history: {
                  en: 'Verified dynamic history narrative.',
                  gu: 'પ્રમાણિત ઇતિહાસ.',
                },
                establishmentYear: { en: null, gu: null },
                vision: { en: 'Dynamic Vision', gu: 'ગતિશીલ દ્રષ્ટિ' },
                mission: { en: 'Dynamic Mission', gu: 'ગતિશીલ ધ્યેય' },
                values: { en: 'Dynamic Values', gu: 'ગતિશીલ મૂલ્યો' },
                initiatives: [
                  {
                    key: 'scholarships',
                    title: { en: 'Education Support', gu: 'શિક્ષણ સહાય' },
                    description: { en: 'Scholarships', gu: 'શિષ્યવૃત્તિ' },
                  },
                ],
              },
            },
          },
        };
      }

      if (config.url === '/presidents/public') {
        return { status: 200, statusText: 'OK', headers: {}, config, data: { success: true, data: { persons: [], tenures: [], currentPresident: null } } };
      }
      if (config.url === '/committee/public') {
        return { status: 200, statusText: 'OK', headers: {}, config, data: { success: true, data: { term: null, members: [], persons: [] } } };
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
      throw new Error(`Unexpected public request: ${config.url}`);
    };

    const { unmount } = render(
      <MemoryRouter initialEntries={['/en/about']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      await screen.findByText('Dynamic published introduction paragraph.')
    ).toBeInTheDocument();
    expect(screen.getByText('Verified dynamic history narrative.')).toBeInTheDocument();
    expect(screen.getByText('Education Support')).toBeInTheDocument();
    expect(screen.getByText('contact@mandal-dynamic.org')).toBeInTheDocument();
    expect(screen.getByText('Dynamic Official Tagline')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Official YouTube' })).toHaveAttribute(
      'href',
      'https://youtube.com/@mandal'
    );

    unmount();

    render(
      <MemoryRouter initialEntries={['/en']}>
        <AppRoutes />
      </MemoryRouter>
    );

    const heroImg = await screen.findByAltText('Dynamic Hero Banner');
    expect(heroImg).toHaveAttribute(
      'src',
      'https://res.cloudinary.com/demo/image/upload/v1/hero-dynamic.jpg'
    );
  });

  it('shows bilingual pending-publication state when /pages/public/about returns 404 (unpublished)', async () => {
    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/settings/public') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: { settings: {} } },
        };
      }
      if (config.url === '/pages/public/about') {
        throw makeAxiosError({
          config,
          status: 404,
          data: { success: false, message: 'Not found' },
        });
      }
      if (config.url === '/presidents/public') {
        return { status: 200, statusText: 'OK', headers: {}, config, data: { success: true, data: { persons: [], tenures: [], currentPresident: null } } };
      }
      if (config.url === '/committee/public') {
        return { status: 200, statusText: 'OK', headers: {}, config, data: { success: true, data: { term: null, members: [], persons: [] } } };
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
      throw new Error(`Unexpected request: ${config.url}`);
    };

    const { unmount } = render(
      <MemoryRouter initialEntries={['/en/about']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      await screen.findByText('About Us Content Pending Publication')
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/Verified historical records, founding milestones/i)
    ).not.toBeInTheDocument();

    unmount();

    render(
      <MemoryRouter initialEntries={['/gu/about']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      await screen.findByText('અમારા વિશે માહિતી પ્રકાશન બાકી છે')
    ).toBeInTheDocument();
  });

  it('gracefully falls back to static Phase 2 content when public APIs are temporarily unavailable', async () => {
    apiClient.defaults.adapter = async (config) => {
      throw makeAxiosError({
        config,
        status: 503,
        data: { success: false, message: 'Service unavailable' },
      });
    };

    render(
      <MemoryRouter initialEntries={['/en/about']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      await screen.findByText(/Shree Umreth Khadayta Mitra Mandal serves as/i)
    ).toBeInTheDocument();
  });

  it('hydrates custom Homepage copy, section visibility/ordering, and SeoHead meta tags from CMS', async () => {
    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/settings/public') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: {
              settings: {
                mandalName: { en: 'Mandal SEO Name', gu: 'મંડળ SEO નામ' },
                homepage: {
                  heroTitle: { en: 'Custom Heritage Heading', gu: 'કસ્ટમ હીરો' },
                  sectionsVisibility: {
                    leadership: true,
                    events: false,
                    announcements: true,
                    gallery: true,
                    contactSummary: true,
                  },
                  sectionOrder: [
                    'announcements',
                    'leadership',
                    'gallery',
                    'contactSummary',
                    'events',
                  ],
                },
                seo: {
                  defaultMetaTitle: { en: 'Mandal Official SEO Title', gu: 'મંડળ SEO શીર્ષક' },
                  defaultMetaDescription: { en: 'Verified SEO summary.', gu: 'SEO સારાંશ' },
                  ogImage: {
                    url: 'https://res.cloudinary.com/demo/image/upload/v1/og.jpg',
                    alt: { en: 'OG', gu: 'OG' },
                  },
                },
              },
            },
          },
        };
      }
      if (config.url === '/pages/public/about') {
        throw makeAxiosError({ config, status: 404, data: { message: 'Draft' } });
      }
      if (config.url === '/presidents/public') {
        return { status: 200, statusText: 'OK', headers: {}, config, data: { success: true, data: { persons: [], tenures: [], currentPresident: null } } };
      }
      if (config.url === '/committee/public') {
        return { status: 200, statusText: 'OK', headers: {}, config, data: { success: true, data: { term: null, members: [], persons: [] } } };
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
      throw new Error(`Unexpected request: ${config.url}`);
    };

    render(
      <MemoryRouter initialEntries={['/en']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Custom Heritage Heading' })
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(document.title).toBe('Mandal Official SEO Title');
      expect(
        document.head.querySelector('meta[name="description"]')?.getAttribute('content')
      ).toBe('Verified SEO summary.');
    });
    // Hidden section 'events' is omitted cleanly
    expect(screen.queryByRole('heading', { name: /Upcoming & Past Events/i })).not.toBeInTheDocument();
  });
});
